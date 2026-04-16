import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, getDoc, setDoc, getDocs } from 'firebase/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase Config
const configPath = path.join(__dirname, 'firebase-applet-config.json');
let db: any = null;

if (fs.existsSync(configPath)) {
  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post('/api/login', async (req, res) => {
    try {
      const { username, password, clientDeviceId } = req.body;
      
      if (!db) {
        return res.status(500).json({ error: 'Database not initialized' });
      }

      if (!username || !password || !clientDeviceId) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      const userRef = doc(db, 'app_users', username);
      const userSnap = await getDoc(userRef);

      // Special case for initial admin creation
      if (!userSnap.exists() && username === 'admin' && password === 'Alijee631') {
        const newAdmin = {
          username: 'admin',
          password: 'Alijee631',
          role: 'admin',
          deviceId: clientDeviceId
        };
        await setDoc(userRef, newAdmin);
        return res.json({ success: true, user: { username: 'admin', role: 'admin' } });
      }

      if (!userSnap.exists()) {
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      const userData = userSnap.data();

      if (userData.password !== password) {
        return res.status(401).json({ error: 'Invalid username or password' });
      }

      // Device Binding Logic
      if (userData.role !== 'admin') {
        if (!userData.deviceId) {
          // Bind to this device
          await setDoc(userRef, { deviceId: clientDeviceId }, { merge: true });
        } else if (userData.deviceId !== clientDeviceId) {
          return res.status(403).json({ error: 'This account is already bound to another device.' });
        }
      }

      res.json({ success: true, user: { username: userData.username, role: userData.role, password: userData.password } });
    } catch (error: any) {
      console.error('Login error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Helper to verify admin
  const verifyAdmin = async (req: express.Request, res: express.Response) => {
    const adminUsername = req.headers['x-admin-username'] as string;
    const adminPassword = req.headers['x-admin-password'] as string;

    if (!adminUsername || !adminPassword) {
      res.status(401).json({ error: 'Missing admin credentials' });
      return false;
    }

    const adminRef = doc(db, 'app_users', adminUsername);
    const adminSnap = await getDoc(adminRef);
    
    if (!adminSnap.exists() || adminSnap.data().password !== adminPassword || adminSnap.data().role !== 'admin') {
      res.status(403).json({ error: 'Unauthorized: Invalid admin credentials' });
      return false;
    }
    return true;
  };

  // Admin: Get all users
  app.get('/api/admin/users', async (req, res) => {
    try {
      if (!db) return res.status(500).json({ error: 'DB not initialized' });
      if (!(await verifyAdmin(req, res))) return;

      const usersSnap = await getDocs(collection(db, 'app_users'));
      const users: any[] = [];
      usersSnap.forEach(doc => {
        const data = doc.data();
        users.push({
          username: data.username,
          password: data.password,
          role: data.role,
          deviceId: data.deviceId,
          isBound: !!data.deviceId
        });
      });

      res.json({ success: true, users });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Create user
  app.post('/api/admin/users', async (req, res) => {
    try {
      const { newUsername, newPassword, role } = req.body;
      
      if (!db) return res.status(500).json({ error: 'DB not initialized' });
      if (!(await verifyAdmin(req, res))) return;

      if (!newUsername || !newPassword) {
        return res.status(400).json({ error: 'Missing fields' });
      }

      const newUserRef = doc(db, 'app_users', newUsername);
      const newUserSnap = await getDoc(newUserRef);
      if (newUserSnap.exists()) {
        return res.status(400).json({ error: 'User already exists' });
      }

      await setDoc(newUserRef, {
        username: newUsername,
        password: newPassword,
        role: role || 'user',
        deviceId: null
      });

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Reset device binding
  app.post('/api/admin/users/:username/reset', async (req, res) => {
    try {
      const targetUsername = req.params.username;
      
      if (!db) return res.status(500).json({ error: 'DB not initialized' });
      if (!(await verifyAdmin(req, res))) return;

      const targetUserRef = doc(db, 'app_users', targetUsername);
      await setDoc(targetUserRef, { deviceId: null }, { merge: true });

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin: Delete user
  app.delete('/api/admin/users/:username', async (req, res) => {
    try {
      const targetUsername = req.params.username;
      
      if (!db) return res.status(500).json({ error: 'DB not initialized' });
      if (!(await verifyAdmin(req, res))) return;

      if (targetUsername === 'admin') {
        return res.status(400).json({ error: 'Cannot delete primary admin' });
      }

      const { deleteDoc } = await import('firebase/firestore');
      const targetUserRef = doc(db, 'app_users', targetUsername);
      await deleteDoc(targetUserRef);

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();