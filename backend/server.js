const WebSocket = require('ws://jogo-da-velha-online-7eoh.onrender.com');
const http = require('http');

const server = http.createServer();
const wss = new WebSocket.Server({ server });

const rooms = new Map();
const clients = new Map();

const winPatterns = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

function generateId() {
    return Math.random().toString(36).substr(2, 9);
}

function checkWinner(board) {
    for (let pattern of winPatterns) {
        const [a, b, c] = pattern;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
            return board[a];
        }
    }
    return null;
}

function checkDraw(board) {
    return board.every(cell => cell !== '');
}

function broadcastRooms() {
    const roomsList = Array.from(rooms.values()).map(room => ({
        id: room.id,
        name: room.name,
        players: room.players.length
    }));

    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            try {
                client.send(JSON.stringify({
                    type: 'roomsList',
                    rooms: roomsList
                }));
            } catch (error) {
                console.error('Erro ao enviar lista de salas:', error);
            }
        }
    });
}

wss.on('connection', (ws) => {
    console.log('Novo cliente conectado');

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            console.log('Mensagem recebida:', data);

            if (data.type === 'getRooms') {
                console.log(`Cliente solicitou salas. Total: ${rooms.size}`);
                const roomsList = Array.from(rooms.values()).map(room => ({
                    id: room.id,
                    name: room.name,
                    players: room.players.length
                }));

                console.log('Salas disponíveis:', roomsList);
                ws.send(JSON.stringify({
                    type: 'roomsList',
                    rooms: roomsList
                }));
            }

            else if (data.type === 'createRoom') {
                const roomId = generateId();
                const room = {
                    id: roomId,
                    name: data.name,
                    password: data.password,
                    players: [],
                    board: ['', '', '', '', '', '', '', '', ''],
                    currentTurn: 'X',
                    rematchVotes: [],
                    createdAt: Date.now()
                };

                rooms.set(roomId, room);

                console.log(`Sala criada: ${data.name} (ID: ${roomId}). Total de salas: ${rooms.size}`);

                ws.send(JSON.stringify({
                    type: 'roomCreated',
                    roomId: roomId
                }));

                console.log('Fazendo broadcast das salas para todos os clientes...');
                broadcastRooms();
            }

            else if (data.type === 'joinRoom') {
                const room = rooms.get(data.roomId);

                if (!room) {
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Sala não encontrada'
                    }));
                    return;
                }

                if (room.password !== data.password) {
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Senha incorreta'
                    }));
                    return;
                }

                if (room.players.length >= 2) {
                    ws.send(JSON.stringify({
                        type: 'error',
                        message: 'Sala cheia'
                    }));
                    return;
                }

                console.log(`Player entrando na sala ${data.roomId}. Players antes: ${room.players.length}`);

                ws.send(JSON.stringify({
                    type: 'joinedRoom',
                    roomId: data.roomId,
                    roomName: room.name
                }));

                broadcastRooms();
            }

            else if (data.type === 'reconnect') {
                const room = rooms.get(data.roomId);
                if (room) {
                    console.log(`Reconexão na sala ${data.roomId}. Players antes: ${room.players.length}`);
                    
                    // Adiciona o player de volta se não estiver na sala
                    const playerIndex = room.players.findIndex(p => p === ws);
                    if (playerIndex === -1) {
                        // Determina símbolo baseado em quantos players já existem
                        const symbol = room.players.length === 0 ? 'X' : 'O';
                        room.players.push(ws);
                        clients.set(ws, { roomId: data.roomId, symbol: symbol });
                        console.log(`Player adicionado com símbolo ${symbol}. Players agora: ${room.players.length}`);
                    }

                    if (room.players.length === 2) {
                        // Inicia o jogo para ambos os players
                        console.log('2 jogadores conectados! Iniciando jogo...');
                        room.players.forEach((player, index) => {
                            const symbol = index === 0 ? 'X' : 'O';
                            try {
                                player.send(JSON.stringify({
                                    type: 'gameStart',
                                    symbol: symbol
                                }));
                            } catch (e) {
                                console.error('Erro ao enviar gameStart:', e);
                            }
                        });
                    } else {
                        ws.send(JSON.stringify({
                            type: 'waitingPlayer'
                        }));
                    }

                    broadcastRooms();
                }
            }

            else if (data.type === 'move') {
                const room = rooms.get(data.roomId);
                if (!room) return;

                if (room.board[data.index] !== '') return;
                if (room.currentTurn !== data.symbol) return;

                room.board[data.index] = data.symbol;
                room.currentTurn = data.symbol === 'X' ? 'O' : 'X';

                room.players.forEach(player => {
                    player.send(JSON.stringify({
                        type: 'move',
                        index: data.index,
                        symbol: data.symbol,
                        nextTurn: room.currentTurn
                    }));
                });

                const winner = checkWinner(room.board);
                const isDraw = checkDraw(room.board);

                if (winner || isDraw) {
                    room.players.forEach(player => {
                        player.send(JSON.stringify({
                            type: 'gameOver',
                            result: winner ? 'win' : 'draw',
                            winner: winner
                        }));
                    });
                }
            }

            else if (data.type === 'rematch') {
                const room = rooms.get(data.roomId);
                if (!room) return;

                if (!room.rematchVotes.includes(ws)) {
                    room.rematchVotes.push(ws);
                }

                if (room.rematchVotes.length === 1) {
                    room.players.forEach(player => {
                        if (player !== ws) {
                            player.send(JSON.stringify({
                                type: 'opponentRematch'
                            }));
                        }
                    });
                } else if (room.rematchVotes.length === 2) {
                    room.board = ['', '', '', '', '', '', '', '', ''];
                    room.currentTurn = 'X';
                    room.rematchVotes = [];

                    room.players.forEach((player, index) => {
                        const symbol = index === 0 ? 'X' : 'O';
                        player.send(JSON.stringify({
                            type: 'bothRematch'
                        }));
                        player.send(JSON.stringify({
                            type: 'gameStart',
                            symbol: symbol
                        }));
                    });
                }
            }

            else if (data.type === 'leaveRoom') {
                const room = rooms.get(data.roomId);
                if (!room) return;

                const playerIndex = room.players.indexOf(ws);
                if (playerIndex !== -1) {
                    room.players.splice(playerIndex, 1);
                    
                    room.players.forEach(player => {
                        player.send(JSON.stringify({
                            type: 'playerLeft'
                        }));
                    });

                    if (room.players.length === 0) {
                        rooms.delete(data.roomId);
                    }

                    clients.delete(ws);
                    broadcastRooms();
                }
            }

        } catch (error) {
            console.error('Erro ao processar mensagem:', error);
        }
    });

    ws.on('close', () => {
        console.log('Cliente desconectado');
        
        const clientData = clients.get(ws);
        if (clientData) {
            const room = rooms.get(clientData.roomId);
            if (room) {
                const playerIndex = room.players.indexOf(ws);
                if (playerIndex !== -1) {
                    room.players.splice(playerIndex, 1);
                    
                    room.players.forEach(player => {
                        try {
                            player.send(JSON.stringify({
                                type: 'playerLeft'
                            }));
                        } catch (e) {}
                    });

                    // Aguarda antes de deletar sala vazia (para reconexão)
                    if (room.players.length === 0) {
                        const roomAge = Date.now() - (room.createdAt || 0);
                        // Se sala tem menos de 2 minutos, aguarda 30 segundos
                        const deleteDelay = roomAge < 120000 ? 30000 : 5000;
                        
                        console.log(`Sala ${clientData.roomId} ficou vazia. Aguardando ${deleteDelay/1000}s antes de deletar.`);
                        
                        setTimeout(() => {
                            const roomCheck = rooms.get(clientData.roomId);
                            if (roomCheck && roomCheck.players.length === 0) {
                                console.log(`Deletando sala vazia ${clientData.roomId}`);
                                rooms.delete(clientData.roomId);
                                broadcastRooms();
                            }
                        }, deleteDelay);
                    }
                }
            }
            clients.delete(ws);
        }
        
        broadcastRooms();
    });
});

server.listen(3000, () => {
    console.log('Servidor rodando na porta 3000');
    console.log('WebSocket disponível em ws://localhost:3000');
});
