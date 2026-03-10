import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Mock database for cameras
  let cameras = [
    {
      id: "cam-1",
      name: "Main Entrance",
      url: "webcam",
      type: "webcam",
      status: "online",
      enabled: true,
      enhancementMode: "auto",
      settings: { gamma: 1.0, clahe: true, noiseReduction: false, sharpen: false }
    },
    {
      id: "cam-2",
      name: "Parking Lot A",
      url: "https://images.unsplash.com/photo-1541888941255-202191fe6bb8?auto=format&fit=crop&w=800&q=80",
      type: "file",
      status: "online",
      enabled: true,
      enhancementMode: "auto",
      settings: { gamma: 1.2, clahe: true, noiseReduction: true, sharpen: true }
    }
  ];

  // API Routes
  app.get("/api/cameras", (req, res) => {
    res.json(cameras);
  });

  app.post("/api/cameras", (req, res) => {
    const newCamera = { ...req.body, id: `cam-${Date.now()}` };
    cameras.push(newCamera);
    res.json(newCamera);
  });

  app.patch("/api/cameras/:id", (req, res) => {
    const { id } = req.params;
    cameras = cameras.map(c => c.id === id ? { ...c, ...req.body } : c);
    res.json(cameras.find(c => c.id === id));
  });

  app.delete("/api/cameras/:id", (req, res) => {
    const { id } = req.params;
    cameras = cameras.filter(c => c.id !== id);
    res.status(204).send();
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
