const express = require('express');
const { Server } = require('socket.io');
const http = require('http');
const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('running on '+ PORT));
