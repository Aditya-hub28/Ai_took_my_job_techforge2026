"use client";

import React, { useState, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import GraphControls from "../components/graph/GraphControls";
import { NodeInspector } from "../components/graph/NodeInspector";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import type { GraphNode } from "../components/graph/FraudGraph3D";

const FraudGraph3D = dynamic(
  () => import("../components/graph/FraudGraph3D"),
  { ssr: false }
);

/** Turns a crashed 3D canvas into a sentence with a way forward. */
class GraphBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return <GraphUnavailable reason="The 3D network stopped while drawing." />;
    return this.props.children;
  }
}

function GraphUnavailable({ reason }: { reason: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
      <p className="text-[15px] font-semibold text-white">The 3D network cannot be drawn here.</p>
      <p className="max-w-[520px] text-[14px] leading-relaxed text-[#8A929E]">
        {reason} The 3D view needs a WebGL canvas. Every account and transfer in it is also on the money-flow
        screen, drawn in 2D.
      </p>
      <Link
        href="/flow"
        className="rounded-md bg-white px-3.5 py-2 text-[14px] font-semibold text-[#07080A] hover:bg-[#E7EAF0]"
      >
        Open the money-flow view
      </Link>
    </div>
  );
}

export default function NetworkPage() {
  // ── Node selection ──
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  // ── Filter state ──
  const [riskThreshold, setRiskThreshold] = useState<number>(0);
  const [showOnlyFraud, setShowOnlyFraud] = useState<boolean>(false);
  const [showOnlyRings, setShowOnlyRings] = useState<boolean>(false);
  const [searchId, setSearchId] = useState<string>("");
  const [searchTrigger, setSearchTrigger] = useState<string>("");

  // ── Stats lifted from graph ──
  // Null until the graph actually reports. A zero here would look like a
  // measurement when the truth is that nothing has been drawn yet.
  const [stats, setStats] = useState<{ totalNodes: number | null; fraudNodes: number | null; rings: number | null }>({
    totalNodes: null,
    fraudNodes: null,
    rings: null,
  });

  // The 3D canvas needs WebGL; check before mounting so a machine without it
  // gets a sentence instead of a blank screen.
  const [webgl, setWebgl] = useState<boolean | null>(null);
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const ok = !!(canvas.getContext("webgl") || canvas.getContext("experimental-webgl"));
      setWebgl(ok);
    } catch {
      setWebgl(false);
    }
  }, []);

  const handleSearch = useCallback(() => {
    setSearchTrigger(searchId.trim());
  }, [searchId]);

  const handleReset = useCallback(() => {
    setRiskThreshold(0);
    setShowOnlyFraud(false);
    setShowOnlyRings(false);
    setSearchId("");
    setSearchTrigger("");
    setSelectedNode(null);
  }, []);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-black">
      <Navbar />

      <div className="flex flex-1 overflow-hidden min-h-0">
        {/* Left sidebar */}
        <GraphControls
          riskThreshold={riskThreshold}
          setRiskThreshold={setRiskThreshold}
          showOnlyFraud={showOnlyFraud}
          setShowOnlyFraud={setShowOnlyFraud}
          showOnlyRings={showOnlyRings}
          setShowOnlyRings={setShowOnlyRings}
          searchId={searchId}
          setSearchId={setSearchId}
          onSearch={handleSearch}
          onReset={handleReset}
          totalNodes={stats.totalNodes}
          fraudNodes={stats.fraudNodes}
          rings={stats.rings}
        />

        {/* 3D Graph canvas — fills remaining space */}
        <div className="flex-1 relative min-w-0 min-h-0">
          {webgl === null ? (
            <p className="px-6 py-10 text-[14px] text-[#8A929E]">Checking whether this browser can draw the 3D view…</p>
          ) : webgl ? (
            <GraphBoundary>
              <FraudGraph3D
                onNodeSelect={setSelectedNode}
                selectedNode={selectedNode}
                riskThreshold={riskThreshold}
                showOnlyFraud={showOnlyFraud}
                showOnlyRings={showOnlyRings}
                searchId={searchTrigger}
                onStatsUpdate={setStats}
              />
            </GraphBoundary>
          ) : (
            <GraphUnavailable reason="This browser reported no WebGL support." />
          )}
        </div>

        {/* Right panel: node inspector */}
        {selectedNode && (
          <NodeInspector
            node={selectedNode}
            onClose={() => setSelectedNode(null)}
          />
        )}
      </div>

      <Footer />
    </div>
  );
}