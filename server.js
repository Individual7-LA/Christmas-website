const express = require('express');
const { Server } = require('socket.io');
const http = require('http');
const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);
const io = new Server(server);
let players = 0;
let list = {};
function playersIn(area) {
   const out = {};
   Object.keys(list).forEach((id) => {
      if (list[id].area === area) { out[id] = list[id]; }
   });
   return out;
}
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
      socket.join('lobby');
      socket.data.area = 'lobby';
      io.to('room').emit('playerJoined',name);
      io.emit('count',players);
});
socket.on('ready',(pos) => {
   list[socket.id] = { name: socket.data.name, x: pos.x, y: pos.y, area:'lobby'};
   socket.emit('currentPlayers', playersIn('lobby'));
   socket.to('lobby').emit('newPlayer', { id: socket.id, name: socket. data. name, x: pos.x, y: pos.y});
});
socket.on('area', (a) => {
   if (!socket.data.joined || !list[socket.id]) {return;}
   if (a.name !== 'lobby' && a.name !== 'snowball') { return; }
   socket.to(socket.data.area).emit('playerLeft', socket.id);
   socket.leave(socket.data.area);
   socket.data.area = a.name;
   socket.join(a.name);
   list[socket.id].area = a.name;
   list[socket.id].x = a.x;
   list[socket.id].y = a.y;
   socket.emit('currentPlayers', playersIn(a.name));
   socket.to(a.name).emit('newPlayer', {id: socket.id, name: socket.data.name, x: a.x, y: a.y });

});
socket.on('move', (pos) => {
   if (!list[socket.id]) { return;}
   list[socket.id].x = pos.x;
   list [socket.id].y = pos.y;
   socket.to(socket.data.area).emit('playerMoved', {id: socket.id, x: pos.x, y: pos.y});
});
socket.on('chat', (text) => {
   if (!socket.data.joined) {return;}
   text = String(text).slice(0,60);
   io.to(socket.data.area).emit('chat',{ id: socket.id, text: text});
});
socket.on('disconnect',() =>{
   if (socket.data.joined) {
      players--;
      io.emit('count',players)
      delete list[socket.id];
            io.to(socket.data.area).emit('playerLeft', socket.id);
   }});
});



const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('running on '+ PORT));