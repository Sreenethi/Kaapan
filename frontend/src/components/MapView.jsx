import { GoogleMap, useJsApiLoader, Polyline, Marker, InfoWindow } from '@react-google-maps/api';
import { useState, useCallback } from 'react';
import { CORRIDORS, FORWARD_POSTS, MAP_CENTER, MAP_ZOOM } from '../utils/constants';
import { getPolylineColor } from '../utils/helpers';

const MAP_STYLES = [
  { elementType: 'geometry',        stylers: [{ color: '#0f1a2e' }] },
  { elementType: 'labels.text.fill',stylers: [{ color: '#94a3b8' }] },
  { elementType: 'labels.text.stroke',stylers: [{ color: '#0f1a2e' }] },
  { featureType: 'road',            elementType: 'geometry', stylers: [{ color: '#1e3a5f' }] },
  { featureType: 'road.highway',    elementType: 'geometry', stylers: [{ color: '#1e4a7f' }] },
  { featureType: 'water',           elementType: 'geometry', stylers: [{ color: '#07122a' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#0a1628' }] },
  { featureType: 'poi',             stylers: [{ visibility: 'off' }] },
  { featureType: 'transit',         stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative',  elementType: 'geometry', stylers: [{ color: '#1e3a5f' }] },
];

const CONTAINER_STYLE = { width: '100%', height: '100%' };

export default function MapView({ statusMap, onCorridorSelect, selectedCorridorId }) {
  const [activeInfoWindow, setActiveInfoWindow] = useState(null);

  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_MAPS_API_KEY || '',
    libraries: ['places'],
  });

  const handleMapClick = useCallback(() => setActiveInfoWindow(null), []);

  if (loadError) {
    return (
      <div className="flex items-center justify-center h-full bg-navy-900 text-red-400 text-sm">
        ⚠ Google Maps failed to load. Check your API key.
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-full bg-navy-900">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-400">Loading tactical map...</p>
        </div>
      </div>
    );
  }

  return (
    <GoogleMap
      mapContainerStyle={CONTAINER_STYLE}
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      options={{
        styles: MAP_STYLES,
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      }}
      onClick={handleMapClick}
    >
      {/* Corridor polylines */}
      {CORRIDORS.map((corridor) => {
        const status = statusMap?.[corridor.id];
        const level  = status?.level || 'LOW';
        const color  = getPolylineColor(level);
        const isSelected = corridor.id === selectedCorridorId;

        return (
          <Polyline
            key={corridor.id}
            path={corridor.waypoints}
            options={{
              strokeColor:   color,
              strokeOpacity: isSelected ? 1 : 0.75,
              strokeWeight:  isSelected ? 5  : 3,
              clickable:     true,
            }}
            onClick={() => {
              onCorridorSelect?.(corridor.id);
              setActiveInfoWindow(corridor.id);
            }}
          />
        );
      })}

      {/* Corridor info windows */}
      {CORRIDORS.map((corridor) => {
        if (activeInfoWindow !== corridor.id) return null;
        const midIdx = Math.floor(corridor.waypoints.length / 2);
        const mid    = corridor.waypoints[midIdx];
        const status = statusMap?.[corridor.id];

        return (
          <InfoWindow
            key={`iw-${corridor.id}`}
            position={mid}
            onCloseClick={() => setActiveInfoWindow(null)}
          >
            <div style={{ background: '#0f1a2e', color: '#e2e8f0', padding: '8px', minWidth: '180px', fontFamily: 'Inter, sans-serif' }}>
              <p style={{ fontWeight: 700, fontSize: '13px', marginBottom: '4px' }}>{corridor.name}</p>
              <p style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px' }}>{corridor.region} · {corridor.distance_km} km</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{
                  fontSize: '11px', fontWeight: 700, padding: '2px 8px', borderRadius: '999px',
                  background: status?.level === 'HIGH' ? 'rgba(239,68,68,0.2)' : status?.level === 'MEDIUM' ? 'rgba(245,158,11,0.2)' : 'rgba(34,197,94,0.2)',
                  color: status?.level === 'HIGH' ? '#ef4444' : status?.level === 'MEDIUM' ? '#f59e0b' : '#22c55e',
                }}>
                  {status?.level || 'LOW'}
                </span>
                {status?.score != null && (
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>Score: {status.score}</span>
                )}
              </div>
              {status?.factors?.[0] && (
                <p style={{ fontSize: '10px', color: '#64748b', marginTop: '6px' }}>{status.factors[0]}</p>
              )}
            </div>
          </InfoWindow>
        );
      })}

      {/* Forward post markers */}
      {FORWARD_POSTS.map((post) => (
        <Marker
          key={post.id}
          position={{ lat: post.lat, lng: post.lng }}
          title={post.name}
          onClick={() => setActiveInfoWindow(`post-${post.id}`)}
          icon={{
            path: window.google.maps.SymbolPath.CIRCLE,
            scale:       6,
            fillColor:   '#00d4aa',
            fillOpacity: 0.9,
            strokeColor: '#0f1a2e',
            strokeWeight: 2,
          }}
        />
      ))}

      {/* Post info windows */}
      {FORWARD_POSTS.map((post) => {
        if (activeInfoWindow !== `post-${post.id}`) return null;
        return (
          <InfoWindow
            key={`iw-post-${post.id}`}
            position={{ lat: post.lat, lng: post.lng }}
            onCloseClick={() => setActiveInfoWindow(null)}
          >
            <div style={{ background: '#0f1a2e', color: '#e2e8f0', padding: '8px', fontFamily: 'Inter, sans-serif' }}>
              <p style={{ fontWeight: 700, fontSize: '13px' }}>{post.name}</p>
              <p style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>Alt: {post.altitude.toLocaleString()} m</p>
              <p style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>
                Corridors: {post.corridors.join(', ')}
              </p>
            </div>
          </InfoWindow>
        );
      })}
    </GoogleMap>
  );
}
