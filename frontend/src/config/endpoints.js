// Environment-aware endpoint resolver:
// - Local Vite dev (:5173): connects to Ops Backend (:4000) and Vision Engine (:8000).
// - Cloud Run / Production unified container: uses same-origin HTTP(S) and WS(S).

export function getServiceEndpoints() {
  if (typeof window === 'undefined') {
    return {
      isDevVite: true,
      opsHttp: 'http://localhost:4000',
      opsWs: 'ws://localhost:4000',
      visionHttp: 'http://localhost:8000',
      visionWs: 'ws://localhost:8000',
      publicAppOrigin: 'http://localhost:5173',
    };
  }

  const { protocol, hostname, host, port, origin } = window.location;
  const isDevVite = port === '5173';
  const wsProto = protocol === 'https:' ? 'wss:' : 'ws:';

  if (isDevVite) {
    return {
      isDevVite: true,
      opsHttp: `http://${hostname}:4000`,
      opsWs: `ws://${hostname}:4000`,
      visionHttp: `http://${hostname}:8000`,
      visionWs: `ws://${hostname}:8000`,
      publicAppOrigin: origin,
    };
  }

  return {
    isDevVite: false,
    opsHttp: origin,
    opsWs: `${wsProto}//${host}`,
    visionHttp: origin,
    visionWs: `${wsProto}//${host}`,
    publicAppOrigin: origin,
  };
}
