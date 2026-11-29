// realtimeHub.js
// Live (WebSocket) connection between the server and admin/tree pages, using Socket.IO.
//
//   - Admin connections: Only logged-in admins can connect (uses the same login session).
//   - Tree connections: Public pages (2D/3D tree) can connect without login for real-time updates.
//   - The server can PUSH messages to connected pages instantly.
//   - If the server goes away (hibernates, crashes), pages notice the dropped connection
//     within seconds and reconnect when it's back.
//
// Messages sent to admin pages (events):
//   server:hello                 right after connecting: server time + how many pages are connected
//   hibernation:snapshot         the recent hibernation events, so a page that just opened has context
//   hibernation:event            one new hibernation event (warning, would-hibernate, blocked, ...)
//   hibernation:policy-updated   someone saved the hibernation policy (so other pages can refresh)
//
// Messages sent to tree pages (events):
//   tree:hello                   right after connecting: server time + how many tree pages are connected
//   tree:update                  new visitor added to database (triggers tree refresh)
// BY ZHI RUO

const { Server } = require('socket.io');

const ADMIN_ROOM = 'admins';
const TREE_ROOM = 'trees';
let io = null;
let snapshotProvider = null;
const adminClients = new Map();   // socket.id -> { username, role, ip, connectedAt }
const treeClients = new Map();     // socket.id -> { ip, connectedAt, pageType }

// A WebSocket handshake is not covered by the browser's same-origin rule, so check it ourselves:
// if the request says it comes from another website, refuse it.
function sameOriginOnly(req, callback) {
    const origin = req.headers.origin;
    if (!origin) return callback(null, true);        // not from a browser page (e.g. a script)
    try {
        callback(null, new URL(origin).host === req.headers.host);
    } catch (err) {
        callback(null, false);
    }
}

// httpServer: the server created in server.js. sessionMiddleware: the express-session middleware.
function attach(httpServer, sessionMiddleware, options = {}) {
    if (io) return io;

    io = new Server(httpServer, {
        // Check the connection often, so a missing server is noticed in about 10 seconds (default is ~45)
        pingInterval: options.pingInterval || 5000,
        pingTimeout: options.pingTimeout || 5000,
        allowRequest: sameOriginOnly
    });

    io.engine.use(sessionMiddleware);   // gives each connection the same login session as the website

    // Middleware: determine if this is an admin or tree connection
    io.use((socket, next) => {
        const user = socket.request.session && socket.request.session.user;
        const clientType = socket.handshake.auth.clientType || socket.handshake.query.clientType;

        if (clientType === 'tree') {
            // Public tree connection - no authentication required
            socket.data.clientType = 'tree';
            socket.data.user = null;
            next();
        } else {
            // Admin connection - requires authentication
            if (!user) return next(new Error('unauthorized'));
            socket.data.clientType = 'admin';
            socket.data.user = { username: user.username, role: user.role };
            next();
        }
    });

    io.on('connection', socket => {
        const clientType = socket.data.clientType;

        if (clientType === 'admin') {
            // Handle admin connection
            const user = socket.data.user;
            adminClients.set(socket.id, {
                username: user.username,
                role: user.role,
                ip: socket.handshake.address,
                connectedAt: new Date().toISOString()
            });
            socket.join(ADMIN_ROOM);

            socket.emit('server:hello', { serverTime: new Date().toISOString(), connectedPages: adminClients.size });
            if (snapshotProvider) {
                try { socket.emit('hibernation:snapshot', snapshotProvider()); } catch (err) { /* snapshot is optional */ }
            }

            socket.on('disconnect', () => adminClients.delete(socket.id));
        } else if (clientType === 'tree') {
            // Handle tree connection (public, no auth)
            const pageType = socket.handshake.auth.pageType || socket.handshake.query.pageType || 'unknown';
            treeClients.set(socket.id, {
                ip: socket.handshake.address,
                connectedAt: new Date().toISOString(),
                pageType
            });
            socket.join(TREE_ROOM);

            socket.emit('tree:hello', { serverTime: new Date().toISOString(), connectedPages: treeClients.size });

            socket.on('disconnect', () => treeClients.delete(socket.id));
        }
    });

    console.log('🔌 Live connection (WebSocket) enabled for admin and tree pages');
    return io;
}

// Lets another module supply the "recent events" sent to a page when it connects
function setSnapshotProvider(fn) {
    snapshotProvider = fn;
}

// Push a message to every connected admin page. Does nothing if the hub is not attached.
function broadcast(event, payload) {
    if (!io) return 0;
    io.to(ADMIN_ROOM).emit(event, payload);
    return adminClients.size;
}

// Push a message to every connected tree page (2D/3D tree). Does nothing if the hub is not attached.
function broadcastTreeUpdate(payload) {
    if (!io) return 0;
    io.to(TREE_ROOM).emit('tree:update', payload);
    return treeClients.size;
}

function connectionCount() {
    return adminClients.size;
}

function treeConnectionCount() {
    return treeClients.size;
}

function connectionList() {
    return [...adminClients.values()].sort((a, b) => a.connectedAt.localeCompare(b.connectedAt));
}

function treeConnectionList() {
    return [...treeClients.values()].sort((a, b) => a.connectedAt.localeCompare(b.connectedAt));
}

// Mainly for tests
function close() {
    if (io) { io.close(); io = null; }
    adminClients.clear();
    treeClients.clear();
    snapshotProvider = null;
}

module.exports = {
    attach,
    setSnapshotProvider,
    broadcast,
    broadcastTreeUpdate,
    connectionCount,
    treeConnectionCount,
    connectionList,
    treeConnectionList,
    close
};
