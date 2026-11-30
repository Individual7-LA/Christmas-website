const express = require('express');
const { Server } = require('socket.io');
const http = require('http');
const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);
const io = new Server(server);

io.on('connection', (socket) =>{
   socket.on('join', (name) =>{
      console.log(name + ' joined');
      if (io.engine.clientsCount > 70) {
         socket.emit('full');
       } else{
         socket.emit('joined')
       }
   })
})





const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('running on '+ PORT));
