graph TD
    subgraph "Input Sources (Zero Custom Hardware)"
        A1[Local Demo CCTV MP4] --> B1
        A2[Phone IP Webcam / RTSP] --> B1
        A3[Laptop Webcam] --> B1
        A4[Synthetic Inflow & Chaos UI] --> C2
    end

    subgraph "Python AI & Vision Engine (FastAPI :8000)"
        B1[OpenCV Frame Reader & Face Blur] --> B2[YOLOv8n ONNX + ByteTrack]
        B1 --> B3[Farneback Optical Flow Panic Detector]
        B2 --> B4[4-Point Homography: Foot Pixels -> Meters]
        B1 --> B5[MJPEG Annotated Video Stream /video_feed]
        B4 --> B6[WebSocket Streamer /ws/vision @ 15 FPS]
        B3 --> B6
    end

    subgraph "React Digital Twin Frontend (Vite :5173)"
        C1[WebSocket Ingestion -> useRef Store] --> C3[HTML5 Canvas 60 FPS Renderer]
        C2[Web Worker: Social-Force Physics + Spatial Hash Grid] --> C3
        C3 --> C4[Density Grid & Crush Predictor]
        C4 --> C5[Auto-Reroute Optimizer & Weighted A* Medic Router]
        C5 --> C6[Web Speech API PA Alerts: MR / HI / EN]
        C7[Black Box 1Hz Replay Scrubber] --> C3
    end

    subgraph "Operations & Persistence Backend (Node.js/Express or FastAPI :4000)"
        D1[REST API: Venues, Calibration, Incidents, Replays]
        D2[WebSocket Hub: /ws/volunteers]
        D3[(MySQL / SQLite Local DB)]
        D4[Telegram / WhatsApp Alert Dispatcher]
    end

    subgraph "Field Devices (No App Install)"
        E1[Judge / Volunteer Phone via QR Code /volunteer/:zone]
    end

    B5 -->|HTTP MJPEG| C3
    B6 -->|JSON Coords + Panic Score| C1
    C4 -->|Alert > 4.0 p/m² for 3s| D1
    D1 --> D3
    D1 --> D2
    D1 --> D4
    D2 -->|Live Alert + Vibration| E1
    E1 -->|Acknowledge Action| D2