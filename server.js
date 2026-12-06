const express = require('express');
const http = require('http');
const app = express();
app.use(express.static(__dirname));
const server = http.createServer(app);
server.listen(4000,() => console.log("running on 4000"));