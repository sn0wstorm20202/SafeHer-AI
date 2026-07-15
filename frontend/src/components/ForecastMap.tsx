"use client";

import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, GeoJSON, Tooltip } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface ForecastMapProps {
  geojsonData: any;
}

function getRiskColor(score: number): string {
  // score is 0-100 from the backend
  if (score < 20) return "#fee5d9";
  if (score < 40) return "#fcae91";
  if (score < 60) return "#fb6a4a";
  if (score < 80) return "#de2d26";
  return "#a50f15";
}

function styleFeature(feature: any) {
  const risk = feature?.properties?.risk_score ?? 0;
  return {
    fillColor: getRiskColor(risk),
    weight: 1,
    opacity: 0.8,
    color: "rgba(255,255,255,0.3)",
    fillOpacity: 0.7,
  };
}

function onEachFeature(feature: any, layer: L.Layer) {
  const props = feature?.properties || {};
  const wardId = props.ward_id || "Unknown";
  const riskScore = props.risk_score != null ? props.risk_score.toFixed(1) : "N/A";
  const wardName = props.ward_name || "";
  const displayName = wardName ? `${wardName} (${wardId})` : wardId;

  (layer as any).bindTooltip(
    `<div style="font-family: sans-serif; font-size: 13px;">
      <strong>${displayName}</strong><br/>
      Risk Score: <span style="color: #f43f5e; font-weight: bold;">${riskScore}</span>
    </div>`,
    { sticky: true, className: "leaflet-tooltip-dark" }
  );

  (layer as any).on({
    mouseover: (e: any) => {
      e.target.setStyle({ weight: 2, color: "#ff6b4a", fillOpacity: 0.9 });
    },
    mouseout: (e: any) => {
      e.target.setStyle(styleFeature(feature));
    },
  });
}

export default function ForecastMap({ geojsonData }: ForecastMapProps) {
  const geoJsonRef = useRef<any>(null);

  useEffect(() => {
    if (geoJsonRef.current && geojsonData) {
      geoJsonRef.current.clearLayers();
      geoJsonRef.current.addData(geojsonData);
    }
  }, [geojsonData]);

  return (
    <MapContainer
      center={[22.5726, 88.3639]}
      zoom={11}
      style={{ height: "100%", width: "100%", borderRadius: "16px", minHeight: "500px" }}
      zoomControl={true}
      attributionControl={false}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://carto.com/">CARTO</a>'
      />
      {geojsonData && (
        <GeoJSON
          key={JSON.stringify(geojsonData).slice(0, 100)}
          data={geojsonData}
          style={styleFeature}
          onEachFeature={onEachFeature}
        />
      )}
    </MapContainer>
  );
}
