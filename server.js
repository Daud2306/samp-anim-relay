const WebSocket = require('ws');

const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

// rooms: Map<roomId, Set<WebSocket>>
const rooms = new Map();

wss.on('connection', (ws) => {
    ws.roomId = null;
    ws.playerId = null;

    ws.on('message', (raw) => {
        let msg;
        try { msg = JSON.parse(raw); } catch { return; }

        // JOIN: { type:"join", room:"servername", id:28 }
        if (msg.type === 'join') {
            const roomId = String(msg.room || 'default').substring(0, 64);
            const playerId = parseInt(msg.id) || 0;

            ws.roomId = roomId;
            ws.playerId = playerId;

            if (!rooms.has(roomId)) rooms.set(roomId, new Set());
            rooms.get(roomId).add(ws);

            console.log(`[+] Player ${playerId} joined room "${roomId}" | total in room: ${rooms.get(roomId).size}`);
            ws.send(JSON.stringify({ type: 'ack', status: 'ok' }));
            return;
        }

        // ANIM: { type:"anim", ifp:"pose", anim:"1" }
        // GANTI bagian handler "anim" di server.js
        if (msg.type === 'anim') {
            if (!ws.roomId || !rooms.has(ws.roomId)) return;

            // Forward packet ASLI, tambah id pengirim
            const packet = JSON.stringify({
                type: 'anim',
                id:   ws.playerId,
                name: String(msg.name || '').substring(0, 63),  // ← tambah ini
                ifp:  String(msg.ifp  || '').substring(0, 63),
                anim: String(msg.anim || '').substring(0, 63)
            });

            let sent = 0;
            for (const client of rooms.get(ws.roomId)) {
                if (client !== ws && client.readyState === WebSocket.OPEN) {
                    client.send(packet);
                    sent++;
                }
            }
            console.log(`[~] Relay anim "${msg.ifp}/${msg.anim}" from ${ws.playerId}(${msg.name}) to ${sent} clients`);
            return;
        }
    });

    ws.on('close', () => {
        if (ws.roomId && rooms.has(ws.roomId)) {
            rooms.get(ws.roomId).delete(ws);
            console.log(`[-] Player ${ws.playerId} left room "${ws.roomId}" | remaining: ${rooms.get(ws.roomId).size}`);
            if (rooms.get(ws.roomId).size === 0) rooms.delete(ws.roomId);
        }
    });

    ws.on('error', () => ws.terminate());
});

console.log(`Relay server running on port ${PORT}`);
