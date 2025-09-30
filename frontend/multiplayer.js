let ws;
const roomsList = document.getElementById('roomsList');
const createRoomBtn = document.getElementById('createRoomBtn');
const createRoomModal = document.getElementById('createRoomModal');
const joinRoomModal = document.getElementById('joinRoomModal');
const cancelCreateBtn = document.getElementById('cancelCreateBtn');
const confirmCreateBtn = document.getElementById('confirmCreateBtn');
const cancelJoinBtn = document.getElementById('cancelJoinBtn');
const confirmJoinBtn = document.getElementById('confirmJoinBtn');
const roomNameInput = document.getElementById('roomName');
const roomPasswordInput = document.getElementById('roomPassword');
const joinPasswordInput = document.getElementById('joinPassword');
const createError = document.getElementById('createError');
const joinError = document.getElementById('joinError');
const joinRoomName = document.getElementById('joinRoomName');

let selectedRoomId = null;

function connectWebSocket() {
    ws = new WebSocket('wss://jogo-da-velha-online-7eoh.onrender.com');

    ws.onopen = () => {
        console.log('Conectado ao servidor');
        ws.send(JSON.stringify({ type: 'getRooms' }));
    };

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
        if (data.type === 'roomsList') {
            displayRooms(data.rooms);
        } else if (data.type === 'roomCreated') {
            localStorage.setItem('roomId', data.roomId);
            localStorage.setItem('roomName', roomNameInput.value);
            localStorage.setItem('isCreator', 'true');
            ws.close();
            window.location.href = 'game-multiplayer.html';
        } else if (data.type === 'joinedRoom') {
            localStorage.setItem('roomId', data.roomId);
            localStorage.setItem('roomName', data.roomName);
            localStorage.setItem('isCreator', 'false');
            ws.close();
            window.location.href = 'game-multiplayer.html';
        } else if (data.type === 'error') {
            if (createRoomModal.classList.contains('active')) {
                createError.textContent = data.message;
            } else if (joinRoomModal.classList.contains('active')) {
                joinError.textContent = data.message;
            }
        }
    };

    ws.onerror = (error) => {
        console.error('Erro WebSocket:', error);
        roomsList.innerHTML = '<p style="color: #f44336;">Erro ao conectar ao servidor. Execute: node server.js</p>';
    };

    ws.onclose = () => {
        console.log('Desconectado do servidor');
        roomsList.innerHTML = '<p style="color: #f44336;">Desconectado do servidor</p>';
        setTimeout(connectWebSocket, 3000);
    };
}

function displayRooms(rooms) {
    if (rooms.length === 0) {
        roomsList.innerHTML = '<p style="color: #999;">Nenhuma sala disponível</p>';
        return;
    }

    roomsList.innerHTML = '';
    rooms.forEach(room => {
        const roomItem = document.createElement('div');
        roomItem.className = 'room-item';
        const playersText = room.players >= 2 ? 'Cheia' : `${room.players} aguardando`;
        roomItem.innerHTML = `
            <div class="room-info">
                <div class="room-name">${room.name}</div>
                <div class="room-players">${playersText}</div>
            </div>
            <button class="join-btn" onclick="openJoinModal('${room.id}', '${room.name}')" ${room.players >= 2 ? 'disabled' : ''}>
                ${room.players >= 2 ? 'Cheia' : 'Entrar'}
            </button>
        `;
        roomsList.appendChild(roomItem);
    });
}

createRoomBtn.addEventListener('click', () => {
    createRoomModal.classList.add('active');
    createError.textContent = '';
    roomNameInput.value = '';
    roomPasswordInput.value = '';
});

cancelCreateBtn.addEventListener('click', () => {
    createRoomModal.classList.remove('active');
});

confirmCreateBtn.addEventListener('click', () => {
    const name = roomNameInput.value.trim();
    const password = roomPasswordInput.value;

    if (!name) {
        createError.textContent = 'Digite o nome da sala';
        return;
    }

    if (!password) {
        createError.textContent = 'Digite a senha';
        return;
    }

    ws.send(JSON.stringify({
        type: 'createRoom',
        name: name,
        password: password
    }));
});

function openJoinModal(roomId, roomName) {
    selectedRoomId = roomId;
    joinRoomModal.classList.add('active');
    joinRoomName.textContent = `Sala: ${roomName}`;
    joinError.textContent = '';
    joinPasswordInput.value = '';
}

cancelJoinBtn.addEventListener('click', () => {
    joinRoomModal.classList.remove('active');
    selectedRoomId = null;
});

confirmJoinBtn.addEventListener('click', () => {
    const password = joinPasswordInput.value;

    if (!password) {
        joinError.textContent = 'Digite a senha';
        return;
    }

    ws.send(JSON.stringify({
        type: 'joinRoom',
        roomId: selectedRoomId,
        password: password
    }));
});

connectWebSocket();

setInterval(() => {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'getRooms' }));
    }
}, 2000);
