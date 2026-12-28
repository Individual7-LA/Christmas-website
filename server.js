const express = require('express');
const { Server } = require('socket.io');
const http = require('http');
const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);
const io = new Server(server);
let players = 0;
let list = {};
let round ={
   active:false,
   id: 0,
   startedAt: 0,
   entrants: new Set(),
   teams: {},
   out: new Set(),
   hadBothTeams: false,
   timeout: null
};
let snowballs ={};
let nextSnowballId = 1;
const WAIT = 60000;
function sendInvite(socket) {
   const wait = round.startedAt - Date.now();
   if (round.active && wait > 0) socket.emit('roundStarted', { wait: wait });
}


function playersIn(area) {
   const out = {};
   Object.keys(list).forEach((id) => {
      if (list[id].area === area) { out[id] = list[id]; }
   });
   return out;
}
function startRound(){
   if(round.active) return;

   round.active = true;
   round.id++;
   round.startedAt = Date.now() + WAIT;
   round.entrants = new Set();
   round.teams = {};
   round.out = new Set();
   round.hadBothTeams = false;

   io.emit('roundStarted', { wait: WAIT });
   setTimeout(checkWinner, WAIT);

   round.timeout = setTimeout(() => {
      const red = standing('red'), blue = standing('blue');
      endRound('time', red === blue ? null : red > blue ? 'Red' : 'Blue');
}, WAIT + 600000);
}
function endRound(reason,winner = null) {
   if(!round.active) return;
   
   round.active = false;

   clearTimeout(round.timeout);
   round.timeout = null;
   io.emit('roundEnded', {
      reason: reason,
      winner: winner
   });

   snowballs = {};
}
function standing(team) {
   return [...round.entrants].filter((id) =>
      round.teams[id] === team && !round.out.has(id) &&
      list[id] && list[id].area === 'snowball'
   ).length;
}
function checkWinner() {
   if (!round.active || !round.hadBothTeams || Date.now() < round.startedAt) return;
   const red = standing('red'), blue = standing('blue');
   if (red === 0 || blue === 0) {
      endRound('winner', red ? 'Red' : blue ? 'Blue' : null);
   }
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
socket.on('ready',(pos) => {sonions
   list[socket.id] = { name: socket.data.name, x: pos.x, y: pos.y, area:'lobby'};
   socket.emit('currentPlayers', playersIn('lobby'));
   socket.to('lobby').emit('newPlayer', { id: socket.id, name: socket. data. name, x: pos.x, y: pos.y});
   sendInvite(socket); 
});
socket.on('area',(a) => { 
   if(!socket.data.joined || !list[socket.id]) {return;}
   if(a.name !== 'lobby' && a.name !== 'snowball' && a.name !== 'sled'){return;}

   let team = null; 
   if (a.name === 'snowball') {
      if (round.active && round.out.has(socket.id)) {
         socket.emit('arenaClosed', "You're out until next round");
         return;
      }
      team = (round.active && round.teams[socket.id]) ||
         (!round.active || standing('red') <= standing('blue') ? 'red' : 'blue');
      if (round.active && standing(team) >= 20) {
         socket.emit('arenaClosed', 'Teams are full');
         return;
      }
   }

   socket.to(socket.data.area).emit('playerLeft', socket.id);
   socket.leave(socket.data.area);

   socket.data.area = a.name;
   socket.join(a.name);
   list[socket.id].area = a.name;

   if (a.name === 'snowball') {
      if (!round.active) startRound();
      round.entrants.add(socket.id);
      round.teams[socket.id] = team;
   }
   list[socket.id].team = team;
   if (team) {
      socket.emit('team', team);
      if (standing('red') > 0 && standing('blue') > 0) round.hadBothTeams = true;
   }

   list[socket.id].x = a.x;
   list[socket.id].y = a.y;

   socket.emit('currentPlayers', playersIn(a.name));

   socket.to(a.name).emit('newPlayer', {
      id: socket.id,
      name: socket.data.name,
      team: team,
      x: a.x, 
      y: a.y
   });
   if(a.name === 'snowball') {
      socket.emit('roundInfo', {
         startedAt:round.startedAt,
         wait: Math.max(0, round.startedAt - Date.now()), duration: 600000
      })
   }
   if (a.name === 'lobby') checkWinner();
   if (a.name === 'lobby') sendInvite(socket);

})
socket.on('throwSnowball', (target) => {
   if(!round.active) return;
   if (Date.now() < round.startedAt) return;
   if(!round.entrants.has(socket.id)) return;
   if(round.out.has(socket.id)) return;
   if(!list[socket.id] || list[socket.id].area !== 'snowball')return;
   if(!Number.isFinite(target.x) || !Number.isFinite(target.y)) return;

   const now = Date.now(); 

   if (now - (socket.data.lastSnowballAt || 0) < 500) return;

   socket.data.lastSnowballAt = now;

   const player = list[socket.id];

   const dx = target.x - player.x;
   const dy = target.y - player.y;
   const distance = Math.hypot(dx, dy);
   
   if(distance === 0) return;
   
   const id = nextSnowballId++;

   snowballs[id] = {
      id: id,
      owner: socket.id,
      team: round.teams[socket.id],
      x: player.x,
      y: player.y,
      vx: (dx / distance) * 450,
      vy: (dy / distance) * 450,
      createdAt: now
   };
   io.to( 'snowball').emit('snowballCreated',{
      id: id,
      owner: socket.id,
      x: player.x,
      y: player.y,
      vx: (dx / distance) * 450,
      vy: (dy / distance) *450,
      createdAt: now
   });
});
socket.on('move', (pos) => {
   if (!list[socket.id]) { return;}
   list[socket.id].x = pos.x;
   list [socket.id].y = pos.y;
   moved.add(socket.id);
});
socket.on('chat', (text) => {
   if (!socket.data.joined) {return;}
   text = String(text).slice(0,60);
   io.to(socket.data.area).emit('chat',{ id: socket.id, text: text});
});
socket.on('disconnect', () => {
   if(socket.data.joined) {
      players--;
      io.emit('count', players);

      delete list[socket.id];

      io.to(socket.data.area).emit('playerLeft', socket.id);

      if(round.entrants.has(socket.id)) {
         checkWinner();
      }

   }
})
});
const moved = new Set();
setInterval(() => {
   const areas = {};
   moved.forEach((id) => {
      const p = list[id];
      if (!p) return;
      (areas[p.area] = areas[p.area] || []).push([id, p.x, p.y]);
   });
   moved.clear();
   Object.keys(areas).forEach((area) => io.to(area).volatile.emit('moves', areas[area]));
}, 33);

const TICK = 30;
const HIT_RADIUS = 25;
const LIFETIME = 1500;

setInterval(() => {
   const balls = Object.values(snowballs);
   if (balls.length === 0) return;

   const now = Date.now();
   const alive = [...round.entrants].filter((id) =>
      !round.out.has(id) && list[id] && list[id].area === 'snowball'
   );

   balls.forEach((ball) => {
      ball.x += ball.vx * (TICK / 1000);
      ball.y += ball.vy * (TICK / 1000);

      const hitId = alive.find((id) => {
         if (round.teams[id] === ball.team || round.out.has(id)) return false;
         const dx = list[id].x - ball.x;
         const dy = list[id].y - ball.y;
         return dx * dx + dy * dy < HIT_RADIUS * HIT_RADIUS;
      }); 

   if (hitId) {
      console.log(list[hitId].name + ' got hit');
      io.to('snowball').emit('snowballHit', { id: ball.id, target: hitId });
      delete snowballs[ball.id];
      round.out.add(hitId);
      checkWinner();
      } else if (now - ball.createdAt > LIFETIME) {
      io.to('snowball').emit('snowballRemoved', ball.id);
      delete snowballs[ball.id];
   }
   }); 6 
}, TICK); 

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('running on '+ PORT));