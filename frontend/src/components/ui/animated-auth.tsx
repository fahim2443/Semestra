'use client';

import React, { useEffect, useRef } from 'react';
import { motion, useAnimation, useInView } from 'framer-motion';
import {
  BookOpen,
  GraduationCap,
  Pencil,
  FileText,
  Lightbulb,
  Calculator,
  Globe,
  Bookmark,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Ripple Background ──────────────────────────────────────────
function Ripple({ className }: { className?: string }) {
  const circles = 8;
  return (
    <div
      className={cn(
        'absolute inset-0 flex items-center justify-center overflow-hidden [mask-image:linear-gradient(to_bottom,white,transparent)]',
        className
      )}
    >
      {Array.from({ length: circles }, (_, i) => {
        const size = 160 + i * 70;
        const opacity = Math.max(0.2 - i * 0.02, 0.04);
        return (
          <div
            key={i}
            className="absolute rounded-full border animate-ripple"
            style={{
              width:  `${size}px`,
              height: `${size}px`,
              opacity,
              animationDelay: `${i * 0.4}s`,
              borderStyle: i % 3 === 2 ? 'dashed' : 'solid',
              borderColor: 'rgba(129, 140, 248, 0.15)',
            }}
          />
        );
      })}
    </div>
  );
}

// ─── Orbiting Circle ────────────────────────────────────────────
interface OrbitingCircleProps {
  children: React.ReactNode;
  radius: number;
  duration?: number;
  delay?: number;
  reverse?: boolean;
  className?: string;
}

function OrbitingCircle({
  children,
  radius,
  duration = 25,
  delay = 0,
  reverse = false,
  className,
}: OrbitingCircleProps) {
  return (
    <div
      className={cn(
        'absolute flex items-center justify-center animate-orbit',
        reverse && '[animation-direction:reverse]',
        className
      )}
      style={
        {
          '--orbit-radius': `${radius}px`,
          animationDuration: `${duration}s`,
          animationDelay: `${-delay}s`,
          width: '44px',
          height: '44px',
          top: '50%',
          left: '50%',
          marginTop: '-22px',
          marginLeft: '-22px',
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
}

// ─── Icon Badge ─────────────────────────────────────────────────
function IconBadge({
  Icon,
  bg,
  text,
}: {
  Icon: React.ElementType;
  bg: string;
  text: string;
}) {
  return (
    <div
      className={cn(
        'flex items-center justify-center w-11 h-11 rounded-xl backdrop-blur-sm border border-white/10 shadow-lg',
        bg
      )}
    >
      <Icon className={cn('w-5 h-5', text)} />
    </div>
  );
}

// ─── Education Icons ────────────────────────────────────────────
const innerIcons = [
  { Icon: BookOpen, bg: 'bg-blue-500/20', text: 'text-blue-300' },
  { Icon: GraduationCap, bg: 'bg-purple-500/20', text: 'text-purple-300' },
  { Icon: Pencil, bg: 'bg-emerald-500/20', text: 'text-emerald-300' },
  { Icon: FileText, bg: 'bg-amber-500/20', text: 'text-amber-300' },
];

const outerIcons = [
  { Icon: Lightbulb, bg: 'bg-yellow-500/20', text: 'text-yellow-300' },
  { Icon: Calculator, bg: 'bg-pink-500/20', text: 'text-pink-300' },
  { Icon: Globe, bg: 'bg-cyan-500/20', text: 'text-cyan-300' },
  { Icon: Bookmark, bg: 'bg-red-500/20', text: 'text-red-300' },
];

// ─── Education Orbit Display ────────────────────────────────────
function EducationOrbitDisplay() {
  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {/* Center icon */}
      <div className="relative z-10 flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-500/20 border border-brand-400/30 backdrop-blur-sm shadow-xl">
        <GraduationCap className="w-8 h-8 text-brand-300" />
      </div>

      {/* Inner ring */}
      {innerIcons.map((icon, i) => (
        <OrbitingCircle
          key={`inner-${i}`}
          radius={85}
          duration={28}
          delay={(28 / innerIcons.length) * i}
        >
          <IconBadge {...icon} />
        </OrbitingCircle>
      ))}

      {/* Outer ring */}
      {outerIcons.map((icon, i) => (
        <OrbitingCircle
          key={`outer-${i}`}
          radius={150}
          duration={38}
          delay={(38 / outerIcons.length) * i}
          reverse
        >
          <IconBadge {...icon} />
        </OrbitingCircle>
      ))}
    </div>
  );
}

// ─── Box Reveal ─────────────────────────────────────────────────
interface BoxRevealProps {
  children: React.ReactNode;
  width?: string;
  boxColor?: string;
  duration?: number;
  delay?: number;
  className?: string;
}

function BoxReveal({
  children,
  width = 'fit-content',
  boxColor = '#6366f1',
  duration = 0.5,
  delay = 0,
  className,
}: BoxRevealProps) {
  const controls = useAnimation();
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });

  useEffect(() => {
    if (isInView) {
      controls.start('visible');
    }
  }, [isInView, controls]);

  return (
    <div
      ref={ref}
      className={className}
      style={{ position: 'relative', width, overflow: 'hidden' }}
    >
      <motion.div
        variants={{
          hidden: { opacity: 0, y: 75 },
          visible: { opacity: 1, y: 0 },
        }}
        initial="hidden"
        animate={controls}
        transition={{ duration, delay, ease: 'easeOut' }}
      >
        {children}
      </motion.div>
      <motion.div
        variants={{
          hidden: { left: 0 },
          visible: { left: '100%' },
        }}
        initial="hidden"
        animate={controls}
        transition={{ duration, delay, ease: 'easeOut' }}
        style={{
          position: 'absolute',
          top: 4,
          bottom: 4,
          left: 0,
          right: 0,
          zIndex: 20,
          background: boxColor,
        }}
      />
    </div>
  );
}

// ─── Animated Auth Layout (Main Export) ─────────────────────────
interface AnimatedAuthLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}

export function AnimatedAuthLayout({
  children,
  title = 'Welcome to Semestra',
  subtitle = 'Share & discover academic materials organized by university, major, and semester.',
}: AnimatedAuthLayoutProps) {
  return (
    <div className="flex min-h-[80vh] items-center justify-center py-4">
      <div className="w-full max-w-5xl overflow-hidden rounded-3xl border border-surface-200 dark:border-surface-700/50 bg-white dark:bg-surface-900/80 shadow-xl dark:shadow-2xl grid grid-cols-1 lg:grid-cols-2">
        {/* Left – Orbit Display */}
        <div className="hidden lg:flex lg:flex-col relative bg-gradient-to-br from-brand-950 via-brand-900 to-surface-950 overflow-hidden">
          {/* Ripple + Orbits */}
          <div className="flex-1 relative flex items-center justify-center min-h-[500px]">
            <Ripple />
            <EducationOrbitDisplay />
          </div>

          {/* Bottom text */}
          <div className="relative z-10 px-10 pb-10">
            <BoxReveal delay={0.3}>
              <h2 className="text-2xl font-bold text-white">{title}</h2>
            </BoxReveal>
            <BoxReveal delay={0.5}>
              <p className="text-sm text-brand-200/80 mt-2 leading-relaxed">
                {subtitle}
              </p>
            </BoxReveal>
          </div>
        </div>

        {/* Right – Form */}
        <div className="p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
          <div className="w-full max-w-sm mx-auto">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default AnimatedAuthLayout;
