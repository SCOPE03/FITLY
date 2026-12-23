"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/client";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Thin accent bar at the very top that fills as the page scrolls. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-accent"
      style={{ scaleX }}
    />
  );
}

/** Scroll reveal: soft blur and lift resolve as the element enters the viewport. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
  blur = 8,
  amount = 0.25,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  blur?: number;
  amount?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y, filter: reduce ? "blur(0px)" : `blur(${blur}px)` }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.85, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

/** One word that rises from behind a mask, like a magazine cover being set. */
export function MaskWord({
  children,
  delay = 0,
  className,
  inView = false,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  inView?: boolean;
}) {
  const reduce = useReducedMotion();
  const variants = {
    hidden: { y: reduce ? "0%" : "115%" },
    show: { y: "0%", transition: { duration: 0.9, delay, ease: EASE } },
  };

  // The trigger sits on the un-clipped wrapper, so the observer can see it.
  return (
    <motion.span
      className="inline-block overflow-hidden pb-[0.14em] -mb-[0.14em] align-bottom"
      initial="hidden"
      animate={inView ? undefined : "show"}
      whileInView={inView ? "show" : undefined}
      viewport={inView ? { once: true, amount: 0.4 } : undefined}
    >
      <motion.span className={cn("inline-block", className)} variants={variants}>
        {children}
      </motion.span>
    </motion.span>
  );
}

/** Pointer-driven tilt shared by the hero stage and the feature cards. */
function useTilt(max: number) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const spring = { stiffness: 160, damping: 18, mass: 0.4 };
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [max, -max]), spring);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-max, max]), spring);

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (reduce || e.pointerType === "touch") return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  }

  function onPointerLeave() {
    mx.set(0);
    my.set(0);
  }

  return { ref, rotateX, rotateY, onPointerMove, onPointerLeave, reduce: !!reduce };
}

/** Card that tilts in 3D toward the pointer. */
export function TiltCard({
  children,
  className,
  innerClassName,
  max = 6,
}: {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  max?: number;
}) {
  const tilt = useTilt(max);
  return (
    <div
      ref={tilt.ref}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      className={className}
      style={{ perspective: 1100 }}
    >
      <motion.div
        className={cn("h-full", innerClassName)}
        style={tilt.reduce ? undefined : { rotateX: tilt.rotateX, rotateY: tilt.rotateY, transformStyle: "preserve-3d" }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/** The hero stage: tilts with the pointer and drifts up as the page scrolls. */
export function TiltStage({ children, className }: { children: ReactNode; className?: string }) {
  const tilt = useTilt(9);
  const { scrollYProgress } = useScroll({ target: tilt.ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 70]);

  return (
    <div
      ref={tilt.ref}
      onPointerMove={tilt.onPointerMove}
      onPointerLeave={tilt.onPointerLeave}
      className={className}
      style={{ perspective: 1400 }}
    >
      <motion.div
        className="relative h-full w-full"
        style={tilt.reduce ? undefined : { rotateX: tilt.rotateX, rotateY: tilt.rotateY, y, transformStyle: "preserve-3d" }}
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1, ease: EASE, delay: 0.15 }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/** A garment card or chip that floats at its own depth inside the 3D stage. */
export function FloatLayer({
  children,
  z = 0,
  className,
  duration = 6,
  delay = 0,
  rotate = 0,
}: {
  children: ReactNode;
  z?: number;
  className?: string;
  duration?: number;
  delay?: number;
  rotate?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={cn("absolute", className)}
      style={{ z, transformStyle: "preserve-3d" }}
      initial={{ rotate }}
      animate={reduce ? { y: 0, rotate } : { y: [0, -10, 0], rotate: [rotate - 1.5, rotate + 1.5, rotate - 1.5] }}
      transition={reduce ? { duration: 0 } : { duration, delay, repeat: Infinity, ease: "easeInOut" }}
    >
      {children}
    </motion.div>
  );
}

/** Image that unwraps from the bottom and drifts with the scroll. */
export function ImageUnwrap({
  src,
  alt,
  className,
  imgClassName,
  parallax = 6,
  priority = false,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  parallax?: number;
  priority?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${parallax}%`, `${parallax}%`]);

  // The reveal trigger sits on the un-clipped outer wrapper, so the observer can see it.
  return (
    <motion.div
      ref={ref}
      className={cn("relative", className)}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.25 }}
    >
      <motion.div
        className="h-full w-full overflow-hidden rounded-[inherit]"
        variants={{
          hidden: { clipPath: reduce ? "inset(0% 0% 0% 0%)" : "inset(0% 0% 100% 0%)" },
          show: { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 1.05, ease: EASE } },
        }}
      >
        <motion.img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          className={cn("h-full w-full object-cover", imgClassName)}
          style={reduce ? { scale: 1.1 } : { scale: 1.1, y }}
        />
      </motion.div>
    </motion.div>
  );
}

/** Wrapper that draws a vertical rule which fills as you scroll through the content. */
export function ScrollTrack({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 80%"] });
  const scaleY = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });

  return (
    <div ref={ref} className={cn("relative", className)}>
      <div className="pointer-events-none absolute bottom-5 left-[19px] top-5 w-px bg-ink/10" aria-hidden="true" />
      <motion.div
        className="pointer-events-none absolute bottom-5 left-[19px] top-5 w-px origin-top bg-accent"
        style={{ scaleY: reduce ? 1 : scaleY }}
        aria-hidden="true"
      />
      {children}
    </div>
  );
}

/** Number that counts up once it is visible. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const [display, setDisplay] = useState(reduce ? value : 0);

  useEffect(() => {
    if (reduce || !inView) return;
    const controls = animate(0, value, {
      duration: 1.2,
      ease: EASE,
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, reduce, value]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}
