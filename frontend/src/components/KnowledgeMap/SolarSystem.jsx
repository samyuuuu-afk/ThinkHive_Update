import React, { useEffect, useRef, useState } from 'react';
import { getKnowledgeMapDocuments } from '../../services/api';

const KnowledgeMapSolarSystem = () => {
  const canvasRef = useRef(null);
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState(null);
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const animationRef = useRef(0);
  const canvasStateRef = useRef({
    width: 1200,
    height: 800,
    centerX: 600,
    centerY: 400,
    sunRadius: 40,
    time: 0
  });

  // Classification colors
  const classificationColors = {
    'INTERNAL': '#FF6B6B',      // Red
    'CONFIDENTIAL': '#FFA500',   // Orange
    'PUBLIC': '#4ECDC4',         // Teal
    'RESTRICTED': '#95E1D3',     // Mint
  };

  // Status colors for glow effect
  const statusColors = {
    'ACTIVE': '#00FF00',         // Green
    'ARCHIVED': '#808080',       // Gray
    'PROCESSING': '#FFFF00',     // Yellow
    'DRAFT': '#87CEEB',          // Sky Blue
  };

  // Fetch documents
  useEffect(() => {
    const fetchDocuments = async () => {
      try {
        const response = await getKnowledgeMapDocuments();
        setDocuments(response.documents);
        setStats(response.stats);
        setLoading(false);
      } catch (err) {
        console.error('Error fetching documents:', err);
        setError(err.message);
        setLoading(false);
      }
    };
    fetchDocuments();
  }, []);

  // Calculate orbital position
  const getOrbitalPosition = (index, total, radius) => {
    const angle = (index / total) * Math.PI * 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    return { x, y, angle };
  };

  // Draw solar system
  useEffect(() => {
    if (!canvasRef.current || documents.length === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const state = canvasStateRef.current;

    const draw = () => {
      // Clear canvas
      ctx.fillStyle = '#0a0e27';
      ctx.fillRect(0, 0, state.width, state.height);

      // Draw background stars
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.3;
      for (let i = 0; i < 100; i++) {
        const x = (Math.sin(i * 12.9898) * 43758.5453) % state.width;
        const y = (Math.cos(i * 78.233) * 43758.5453) % state.height;
        const size = Math.random() * 1.5;
        ctx.fillRect(x, y, size, size);
      }
      ctx.globalAlpha = 1;

      // Draw sun (organization center)
      const sunGradient = ctx.createRadialGradient(
        state.centerX, state.centerY, 5,
        state.centerX, state.centerY, state.sunRadius
      );
      sunGradient.addColorStop(0, '#FFEB3B');
      sunGradient.addColorStop(1, '#FFA500');
      ctx.fillStyle = sunGradient;
      ctx.fillRect(
        state.centerX - state.sunRadius,
        state.centerY - state.sunRadius,
        state.sunRadius * 2,
        state.sunRadius * 2
      );

      // Draw sun glow
      ctx.strokeStyle = 'rgba(255, 235, 59, 0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(state.centerX, state.centerY, state.sunRadius + 15, 0, Math.PI * 2);
      ctx.stroke();

      // Organize documents by orbital rings
      const orbits = [150, 280, 410, 540];
      let docIndex = 0;

      orbits.forEach((orbitRadius, orbitIndex) => {
        // Draw orbit line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(state.centerX, state.centerY, orbitRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Calculate docs in this orbit
        const docsPerOrbit = Math.ceil(documents.length / orbits.length);
        const orbitDocs = documents.slice(
          docIndex,
          Math.min(docIndex + docsPerOrbit, documents.length)
        );

        orbitDocs.forEach((doc, idx) => {
          const pos = getOrbitalPosition(
            idx + state.time * 0.01,
            orbitDocs.length,
            orbitRadius
          );

          const x = state.centerX + pos.x;
          const y = state.centerY + pos.y;

          // Planet size based on document weight
          const planetRadius = Math.max(8, Math.min(20, doc.document_weight * 15));

          // Get colors
          const classColor = classificationColors[doc.classification] || '#4ECDC4';
          const statusColor = statusColors[doc.status] || '#00FF00';

          // Draw planet glow
          ctx.fillStyle = statusColor;
          ctx.globalAlpha = 0.3;
          ctx.beginPath();
          ctx.arc(x, y, planetRadius + 8, 0, Math.PI * 2);
          ctx.fill();

          // Draw planet
          ctx.globalAlpha = 1;
          ctx.fillStyle = classColor;
          ctx.beginPath();
          ctx.arc(x, y, planetRadius, 0, Math.PI * 2);
          ctx.fill();

          // Draw status ring
          ctx.strokeStyle = statusColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, planetRadius + 3, 0, Math.PI * 2);
          ctx.stroke();

          // Store document position for hover detection
          doc.screenX = x;
          doc.screenY = y;
          doc.radius = planetRadius;
        });

        docIndex += docsPerOrbit;
      });

      // Draw selected document info
      if (selectedDoc) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(10, 10, 350, 200);

        ctx.strokeStyle = '#4ECDC4';
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, 350, 200);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 14px Arial';
        ctx.fillText('Document Details', 20, 35);

        ctx.font = '12px Arial';
        ctx.fillStyle = '#CCCCCC';
        let yPos = 60;
        const lines = [
          `File: ${selectedDoc.filename}`,
          `Classification: ${selectedDoc.classification}`,
          `Status: ${selectedDoc.status}`,
          `Usage: ${selectedDoc.usage_tag}`,
          `Age: ${selectedDoc.age_tag}`,
          `Weight: ${selectedDoc.document_weight.toFixed(2)}`,
        ];

        lines.forEach(line => {
          ctx.fillText(line, 20, yPos);
          yPos += 22;
        });
      }

      // Draw legend
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(state.width - 250, 10, 240, 150);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px Arial';
      ctx.fillText('Classifications:', state.width - 240, 30);

      let legendY = 50;
      Object.entries(classificationColors).forEach(([key, color]) => {
        ctx.fillStyle = color;
        ctx.fillRect(state.width - 240, legendY - 8, 12, 12);
        ctx.fillStyle = '#CCCCCC';
        ctx.font = '11px Arial';
        ctx.fillText(key, state.width - 220, legendY);
        legendY += 20;
      });

      state.time++;
      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => cancelAnimationFrame(animationRef.current);
  }, [documents, selectedDoc]);

  // Handle canvas click
  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    for (let doc of documents) {
      const distance = Math.sqrt(
        Math.pow(x - doc.screenX, 2) + Math.pow(y - doc.screenY, 2)
      );
      if (distance <= (doc.radius || 20) + 10) {
        setSelectedDoc(selectedDoc?.id === doc.id ? null : doc);
        return;
      }
    }
    setSelectedDoc(null);
  };

  if (loading) return <div className="p-8 text-center">Loading knowledge map...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Error: {error}</div>;

  return (
    <div className="w-full h-screen bg-gradient-to-b from-gray-900 to-black p-4">
      <div className="mb-4">
        <h1 className="text-3xl font-bold text-white mb-2">Knowledge Map - Solar System</h1>
        {stats && (
          <div className="text-gray-300 text-sm">
            Total Documents: <span className="font-bold">{stats.total}</span>
            {' | '}
            Classifications: {Object.entries(stats.by_classification).map(([k, v]) => `${k}: ${v}`).join(', ')}
          </div>
        )}
      </div>
      <canvas
        ref={canvasRef}
        width={1200}
        height={700}
        onClick={handleCanvasClick}
        className="w-full border-2 border-cyan-500 rounded-lg cursor-pointer bg-black"
      />
      <p className="text-gray-400 text-sm mt-2">Click on any planet to view document details</p>
    </div>
  );
};

export default KnowledgeMapSolarSystem;
