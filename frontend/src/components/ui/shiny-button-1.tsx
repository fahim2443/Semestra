"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";

interface GlowButtonProps {
  children?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  className?: string;
}

const GlowButton = ({
  children = "Register",
  onClick,
  disabled,
  className,
}: GlowButtonProps) => {
  const id = useId().replace(/:/g, "");
  const filters = {
    unopaq: `unopaq-${id}`,
    unopaq2: `unopaq2-${id}`,
    unopaq3: `unopaq3-${id}`,
  };

  return (
    <div className={cn("relative group", className)}>
      {/* SVG Filters */}
      <svg style={{ position: "absolute", width: 0, height: 0 }}>
        <filter
          width="300%"
          x="-100%"
          height="300%"
          y="-100%"
          id={filters.unopaq}
        >
          <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 9 0" />
        </filter>
        <filter
          width="300%"
          x="-100%"
          height="300%"
          y="-100%"
          id={filters.unopaq2}
        >
          <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 3 0" />
        </filter>
        <filter
          width="300%"
          x="-100%"
          height="300%"
          y="-100%"
          id={filters.unopaq3}
        >
          <feColorMatrix values="1 0 0 0.2 0 0 1 0 0.2 0 0 0 1 0.2 0 0 0 0 2 0" />
        </filter>
      </svg>

      {/* Clickable overlay */}
      <button
        onClick={onClick}
        disabled={disabled}
        className="absolute inset-0 z-20 outline-none border-none rounded-[17px] cursor-pointer opacity-0"
      />

      {/* Button Container */}
      <div className="relative">
        {/* Outer Glow Layer */}
        <div
          className="absolute inset-0 -z-20 opacity-50 overflow-hidden transition-opacity duration-300
                     group-hover:opacity-75 group-active:opacity-100"
          style={{ filter: `blur(2em) url(#${filters.unopaq})` }}
        >
          <div
            className="absolute inset-[-150%] group-hover:animate-[speen_8s_cubic-bezier(0.56,0.15,0.28,0.86)_infinite,woah_4s_infinite]"
            style={{
              background: "linear-gradient(90deg, #818cf8 30%, #0000 50%, #6366f1 70%)",
            }}
          />
        </div>

        {/* Middle Glow Layer */}
        <div
          className="absolute inset-[-0.125em] -z-20 opacity-50 overflow-hidden transition-opacity duration-300
                     group-hover:opacity-75 group-active:opacity-100"
          style={{
            filter: `blur(0.25em) url(#${filters.unopaq2})`,
            borderRadius: "0.75em",
          }}
        >
          <div
            className="absolute inset-[-150%] group-hover:animate-[speen_8s_cubic-bezier(0.56,0.15,0.28,0.86)_infinite,woah_4s_infinite]"
            style={{
              background: "linear-gradient(90deg, #a5b4fc 20%, #0000 45% 55%, #818cf8 80%)",
            }}
          />
        </div>

        {/* Button Border */}
        <div className="p-0.5 bg-[#0005] rounded-xl">
          <div className="relative">
            {/* Inner Glow Layer */}
            <div
              className="absolute inset-[-2px] -z-10 opacity-50 overflow-hidden transition-opacity duration-300
                         group-hover:opacity-75 group-active:opacity-100"
              style={{
                filter: `blur(2px) url(#${filters.unopaq3})`,
                borderRadius: "inherit",
              }}
            >
              <div
                className="absolute inset-[-150%] group-hover:animate-[speen_8s_cubic-bezier(0.56,0.15,0.28,0.86)_infinite,woah_4s_infinite]"
                style={{
                  background: "linear-gradient(90deg, #c7d2fe 30%, #0000 45% 55%, #a5b4fc 70%)",
                }}
              />
            </div>

            {/* Button Surface */}
            <div className="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-surface-900 dark:bg-[#111215] text-white rounded-xl overflow-hidden text-sm font-medium whitespace-nowrap">
              {children}
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes speen {
          0% {
            transform: rotate(10deg);
          }
          50% {
            transform: rotate(190deg);
          }
          100% {
            transform: rotate(370deg);
          }
        }
        @keyframes woah {
          0%,
          100% {
            transform: scale(1);
          }
          50% {
            transform: scale(0.75);
          }
        }
      `}</style>
    </div>
  );
};

export { GlowButton };
