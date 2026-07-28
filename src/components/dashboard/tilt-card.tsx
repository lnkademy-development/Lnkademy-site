"use client";

import { useState, useRef } from "react";

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}

export function TiltCard({ children, className = "", intensity = 6 }: TiltCardProps) {
  const [transform, setTransform] = useState("");
  const [isHovered, setIsHovered] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTransform(
      `perspective(600px) rotateX(${-y * intensity}deg) rotateY(${x * intensity}deg) scale(1.02)`
    );
  };

  const handleMouseLeave = () => {
    setTransform("");
    setIsHovered(false);
  };

  return (
    <div
      ref={ref}
      className={`transition-all duration-200 ease-out ${className}`}
      style={{
        transform: transform || "perspective(600px) rotateX(0) rotateY(0) scale(1)",
        transformStyle: "preserve-3d",
        willChange: isHovered ? "transform" : "auto",
      }}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </div>
  );
}
