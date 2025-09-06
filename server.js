import express from "express";
import axios from "axios";
import { PassThrough } from "stream";
import ffmpeg from "fluent-ffmpeg";
import { Configuration, OpenAIApi } from "openai";

const app = express();
const PORT = process.env.PORT || 3030;

app.use(express.json());

// Configuração do OpenAI – substitua "SUA_API_KEY_AQUI" pela sua chave de API
const configuration = new Configuration({
  apiKey: process.env.OPENAI_API_KEY, // Ler a chave da variável de ambiente
});
const openai = new OpenAIApi(configuration);

app.post("/webhook", async (req, res) => {
  const videoUrl = req.body?.data?.videoUrl;
  if (!videoUrl) {
    return res.status(400).json({ error: "Nenhuma URL encontrada em data.videoUrl" });
  }

  try {
    console.log("Baixando vídeo como stream...");
    const response = await axios({
      method: "GET",
      url: videoUrl,
      responseType: "stream",
      timeout: 60000,
    });

    // Cria um PassThrough para receber o áudio convertido
    const audioStream = new PassThrough();
    console.log("Iniciando conversão para áudio via FFmpeg...");
    ffmpeg(response.data)
      .noVideo()
      .audioCodec("libmp3lame")
      .audioBitrate("192k")
      .audioChannels(2)
      .audioFrequency(44100)
      .format("mp3")
      .on("error", (err) => {
        console.error("Erro na conversão:", err);
        return res.status(500).json({ error: "Erro na conversão do vídeo para áudio" });
      })
      .pipe(audioStream, { end: true });

    // Acumula os dados do áudio em memória
    const chunks = [];
    audioStream.on("data", (chunk) => {
      chunks.push(chunk);
      console.log(`Recebido ${chunk.length} bytes de áudio`);
    });

    audioStream.on("end", async () => {
      const audioBuffer = Buffer.concat(chunks);
      console.log("Áudio acumulado, tamanho total:", audioBuffer.length);

      // Cria um stream a partir do buffer usando PassThrough
      const bufferStream = new PassThrough();
      bufferStream.end(audioBuffer);
      // Adiciona a propriedade 'path' para que o OpenAI reconheça o nome do arquivo
      bufferStream.path = "audio.mp3";

      console.log("Enviando áudio para transcrição...");
      try {
        const transcription = await openai.createTranscription(
          bufferStream,
          "whisper-1"
        );
        console.log("Transcrição concluída.");
        return res.status(200).json({ transcription: transcription.data.text });
      } catch (err) {
        console.error("Erro na transcrição:", err);
        return res.status(500).json({ error: "Erro na transcrição do áudio" });
      }
    });

    audioStream.on("error", (err) => {
      console.error("Erro no processamento do áudio:", err);
      return res.status(500).json({ error: "Erro no processamento do áudio" });
    });
  } catch (err) {
    console.error("Erro no processo de download ou conversão:", err);
    return res.status(500).json({ error: "Erro no processo de download ou conversão" });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
