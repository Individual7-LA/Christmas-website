const express = require('express');
const { Server } = require('socket.io');
const http = require('http');
const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);
const io = new Server(server);
let players = 0;
let list = {};
io.on('connection',(socket) =>{
   socket.emit('count',players);

   socket.on('join',(name) =>{
      if(socket.data.joined) {return; }
      if(players >= 70) {
         socket.emit('full');
         return;
      }
      players++;
      socket.data.joined = true;
      socket.data.name = name
      console.log(name+' joined');
      socket.emit('joined');
      socket.join('room');
      io.to('room').emit('playerJoined',name);
      io.emit('count',players);
});
socket.on('ready', (pos) => {
   list[socket.id] = { name: socket.data.name, x: pos.x, y: pos.y}
   socket.emit('currentPlayers', list);
   socket.to('room').emit('newPlayer', { id: socket.id, name: socket.data.name, x: pos.x, y: pos.y});

});
socket.on('move', (pos) => {
   if (!list[socket.id]) { return;}
   list[socket.id].x = pos.x;
   list [socket.id].y = pos.y;
   socket.to('room').emit('playerMoved', { id: socket.id, x: pos.x, y: pos.y});
});
socket.on('chat', (text) => {
   if (!socket.data.joined) {return;}
   text = String(text).slice(0,60);
   io.to('room').emit('chat', { id: socket.id, text: text});
});
socket.on('disconnect',() =>{
   if (socket.data.joined) {
      players--;
      io.emit('count',players)
      delete list[socket.id];
      io.to('room').emit('playerLeft', socket.id);
   }});
});



const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('running on '+ PORT));