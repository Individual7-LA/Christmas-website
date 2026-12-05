const express = require('express');
const { Server } = require('socket.io');
const http = require('http');
const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);
const io = new Server(server);

let players = 0;
io.on('connection', (socket) =>{
   socket.emit('count',players);

   let player;
   let keys;

   function preload(){
      this.load.image('lobby', 'maps/lobby.png');
   }

   socket.on('join', (name) =>{
      if(socket.data.joined) {return; }
      if(players >= 70) {
         socket.emit('full');
         return;
      }
      players++;
      socket.data.joined = true;
      console.log(name + ' joined');
      socket.emit('joined');
      socket.join('room');
      io.to('room').emit('playerJoined',name);
      io.emit('count',players);
   });
   socket.on('disconnect',() => {
      if (socket.data.joined) {
         players--;
         io.emit('count',players)
      }
   });
});





const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('running on '+ PORT));
