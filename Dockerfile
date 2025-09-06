# Use uma imagem Node.js que inclua o build essentials para compilar dependências
# e facilite a instalação do ffmpeg. Node 18 é uma boa escolha LTS.
FROM node:18-slim

# Instala o ffmpeg
RUN apt-get update && apt-get install -y ffmpeg --no-install-recommends && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Define o diretório de trabalho dentro do contêiner
WORKDIR /usr/src/app

# Copia package.json e package-lock.json (ou npm-shrinkwrap.json)
COPY package*.json ./

# Instala as dependências do projeto
# Usar 'npm ci' é geralmente recomendado para builds CI/produção pois usa o package-lock.json estritamente
RUN npm ci --only=production

# Copia o restante dos arquivos da aplicação para o diretório de trabalho
COPY . .

# Expõe a porta em que o aplicativo será executado
EXPOSE 3030

# Define a variável de ambiente PORT (opcional, se você quiser sobrescrever a padrão do app)
# ENV PORT=3030 # Descomente se seu app precisar de process.env.PORT diferente de 3030

# Comando para executar a aplicação
CMD [ "node", "server.js" ]
