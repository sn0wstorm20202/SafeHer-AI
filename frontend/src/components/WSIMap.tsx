"use client";

import { useEffect, useRef, useCallback } from "react";
import { MapContainer, TileLayer, GeoJSON } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface WSIMapProps {
  geojsonData: any;
  selectedWardId: string;
  onSelectWard: (wardId: string) => void;
}

export default function WSIMap({ geojsonData, selectedWardId, onSelectWard }: WSIMapProps) {
  function styleFeature(feature: any) {
    const wardId = feature?.properties?.ward_id || "";
    const isSelected = wardId === selectedWardId;
    return {
      fillColor: isSelected ? "#ff6b4a" : "rgba(45, 212, 191, 0.3)",
      weight: isSelected ? 3 : 1,
      opacity: 0.8,
      color: isSelected ? "#ff6b4a" : "rgba(255,255,255,0.2)",
      fillOpacity: isSelected ? 0.7 : 0.3,
    };
  }

  function onEachFeature(feature: any, layer: L.Layer) {
    const props = feature?.properties || {};
    const wardId = props.ward_id || "Unknown";
    const wardName = props.ward_name || "";

    (layer as any).bindTooltip(
      `<div style="font-family: sans-serif; font-size: 13px;">
        <strong>${wardName || wardId}</strong>
      </div>`,
      { sticky: true, className: "leaflet-tooltip-dark" }
    );

    (layer as any).on({
      click: () => {
        onSelectWard(wardId);
      },
      mouseover: (e: any) => {
        if (wardId !== selectedWardId) {
          e.target.setStyle({ fillOpacity: 0.5, weight: 2, color: "rgba(255,255,255,0.5)" });
        }
      },
      mouseout: (e: any) => {
        e.target.setStyle(styleFeature(feature));
      },
    });
  }

  return (
    <MapContainer
      center={[22.5726, 88.3639]}
      zoom={11}
      style={{ height: "100%", width: "100%", borderRadius: "16px", minHeight: "400px" }}
      zoomControl={true}
      attributionControl={false}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://carto.com/">CARTO</a>'
      />
      {geojsonData && (
        <GeoJSON
          key={selectedWardId + JSON.stringify(geojsonData).slice(0, 50)}
          data={geojsonData}
          style={styleFeature}
          onEachFeature={onEachFeature}
        />
      )}
    </MapContainer>
  );
}
