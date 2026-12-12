import React, { useEffect, useRef, useState, useCallback } from 'react';
import { authStore } from '../../store';
import { QUOTES } from '../../utils/quotes';

function ParticleAnimation({ imgRef, onCreated, isCreated }: { imgRef: React.RefObject<HTMLImageElement | null>, onCreated: () => void, isCreated: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const imgElement = imgRef.current;
    if (!canvas || !imgElement) return;
    
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    let animationFrameId: number;
    let particles: Particle[] = [];
    
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    class Particle {
      x: number;
      y: number;
      baseX: number;
      baseY: number;
      size: number;
      color: string;
      alpha: number;
      delay: number;
      speed: number;

      constructor(x: number, y: number, color: string) {
        // Spawn from far outside the edges of the screen
        const side = Math.floor(Math.random() * 4);
        if (side === 0) { // Top
          this.x = Math.random() * canvas.width;
          this.y = -50 - Math.random() * 200;
        } else if (side === 1) { // Right
          this.x = canvas.width + 50 + Math.random() * 200;
          this.y = Math.random() * canvas.height;
        } else if (side === 2) { // Bottom
          this.x = Math.random() * canvas.width;
          this.y = canvas.height + 50 + Math.random() * 200;
        } else { // Left
          this.x = -50 - Math.random() * 200;
          this.y = Math.random() * canvas.height;
        }
        
        this.baseX = x;
        this.baseY = y;
        this.size = Math.random() * 0.8 + 0.3; // Tiny dots
        this.color = color;
        this.alpha = 0;
        this.delay = Math.random() * 60; // Spread out the start
        this.speed = Math.random() * 0.04 + 0.02; 
      }

      draw(ctx: CanvasRenderingContext2D) {
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      update(frames: number) {
        if (frames < this.delay) return;
        
        const dx = this.baseX - this.x;
        const dy = this.baseY - this.y;
        
        this.x += dx * this.speed;
        this.y += dy * this.speed;

        if (this.alpha < 1) {
          this.alpha += 0.02;
        }
      }
    }

    const initParticles = () => {
      // Get exact position of the DOM image
      const rect = imgElement.getBoundingClientRect();
      // Wait until we have a real size before generating particles
      if (!rect.width) return;
      
      const scaledW = rect.width;
      const scaledH = rect.height;
      const x = rect.left;
      const y = rect.top;

      // Ensure canvas matches window size
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      // Draw image to a temporary canvas to get pixel data
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = scaledW;
      tempCanvas.height = scaledH;
      const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
      if (!tempCtx) return;

      tempCtx.drawImage(imgElement, 0, 0, scaledW, scaledH);
      const imageData = tempCtx.getImageData(0, 0, scaledW, scaledH);
      
      particles = [];
      const data = imageData.data;
      const step = 2; // High density for a full logo

      for (let yPos = 0; yPos < scaledH; yPos += step) {
        for (let xPos = 0; xPos < scaledW; xPos += step) {
          const index = (yPos * scaledW + xPos) * 4;
          const alpha = data[index + 3];
          if (alpha > 128) {
            const r = data[index];
            const g = data[index + 1];
            const b = data[index + 2];
            particles.push(new Particle(x + xPos, y + yPos, `rgba(${r},${g},${b},1)`));
          }
        }
      }
    };

    let frames = 0;
    let hasCalledOnCreated = false;
    
    const animate = () => {
      frames++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      const rect = imgElement.getBoundingClientRect();
      const logoCenterX = rect.left + rect.width / 2;
      const logoCenterY = rect.top + rect.height / 2;

      let allSettled = true;
      for (let i = 0; i < particles.length; i++) {
        particles[i].draw(ctx);
        particles[i].update(frames);
        
        const dx = particles[i].baseX - particles[i].x;
        const dy = particles[i].baseY - particles[i].y;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          allSettled = false;
        }
      }

      // Once particles settle, show the actual image smoothly to perfect the logo
      // and trigger the text reveal.
      if (particles.length > 0 && (allSettled || frames > 180)) {
        imgElement.style.opacity = '1';
        if (!hasCalledOnCreated) {
          hasCalledOnCreated = true;
          onCreated();
        }
      } else {
        imgElement.style.opacity = '0';
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    let initTimeout: NodeJS.Timeout;
    const tryInit = () => {
      if (imgElement.complete && imgElement.naturalWidth > 0) {
        initParticles();
        animate();
      } else {
        imgElement.onload = () => {
          initParticles();
          animate();
        };
      }
    };
    
    // Slight delay to ensure DOM layout is calculated for getBoundingClientRect
    initTimeout = setTimeout(tryInit, 50);

    return () => {
      clearTimeout(initTimeout);
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resize);
    };
  }, [imgRef, onCreated]);

  return (
    <canvas 
      ref={canvasRef} 
      style={{ 
        position: 'absolute', 
        inset: 0, 
        zIndex: 0, 
        pointerEvents: 'none',
        opacity: isCreated ? 0 : 1,
        transition: 'opacity 1.5s ease',
        filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1))'
      }} 
    />
  );
}

export default function WelcomeScreen({ onComplete }: { onComplete: () => void }) {
  const { user } = authStore();
  
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const [isVisible, setIsVisible] = useState(true);
  const [isCreated, setIsCreated] = useState(false);
  const [quote, setQuote] = useState('');
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)]);
  }, []);

  const handleCreated = useCallback(() => {
    setIsCreated(true);
  }, []);

  useEffect(() => {
    // Increased to 7 seconds to let the animations play out fully
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onComplete, 800); // Wait for fade out animation
    }, 7000); 
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'var(--bg-primary)',
      zIndex: 99999,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      opacity: isVisible ? 1 : 0,
      transition: 'opacity 0.8s ease',
      pointerEvents: isVisible ? 'all' : 'none'
    }}>
      <ParticleAnimation imgRef={imgRef} onCreated={handleCreated} isCreated={isCreated} />
      
      <style>{`
        @keyframes textShimmer {
          to {
            background-position: -200% center;
          }
        }
        @keyframes imageShimmer {
          0% {
            -webkit-mask-position: 250% center;
            mask-position: 250% center;
          }
          100% {
            -webkit-mask-position: -250% center;
            mask-position: -250% center;
          }
        }
      `}</style>
      
      <div style={{ 
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
        transition: 'transform 0.8s ease',
        width: '100%',
        padding: '0 24px',
        boxSizing: 'border-box',
        textAlign: 'center',
        position: 'relative',
        zIndex: 1
      }}>
        {/* Above the logo */}
        <h2 style={{ 
          fontSize: 'clamp(1.5rem, 5vw, 2rem)', 
          color: '#1a9488', 
          marginBottom: '24px', 
          fontWeight: 600,
          fontFamily: "'Playfair Display', serif",
          opacity: isCreated ? 1 : 0,
          transform: isCreated ? 'translateY(0)' : 'translateY(15px)',
          transition: 'opacity 1.5s ease 0.3s, transform 1.5s ease 0.3s',
          margin: '0 0 24px 0'
        }}>
          {user?.full_name ? `${getGreeting()}, ${user.full_name.split(' ')[0]}` : getGreeting()}
        </h2>

        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
          <img 
            ref={imgRef}
            src="/selaura-logo-full.png" 
            alt="Selaura Logo" 
            style={{ 
              height: 'clamp(100px, 15vw, 140px)', // Make logo slightly responsive too
              objectFit: 'contain', 
              opacity: 0, 
              transition: 'opacity 1.5s ease',
              filter: 'drop-shadow(0 8px 16px rgba(0, 0, 0, 0.1))'
            }} 
          />
          {/* Shimmer Overlay Image */}
          <img 
            src="/selaura-logo-full.png" 
            alt="" 
            style={{ 
              position: 'absolute',
              top: 0,
              height: 'clamp(100px, 15vw, 140px)',
              objectFit: 'contain',
              opacity: isCreated ? 1 : 0,
              filter: 'brightness(1.5) saturate(1.2)',
              WebkitMaskImage: 'linear-gradient(-45deg, transparent 40%, rgba(255,255,255,1) 50%, transparent 60%)',
              WebkitMaskSize: '250% auto',
              WebkitMaskRepeat: 'no-repeat',
              animation: 'imageShimmer 4s linear infinite',
              pointerEvents: 'none'
            }} 
          />
        </div>
        <span style={{ 
          fontWeight: 700, 
          fontSize: 'clamp(3rem, 10vw, 4rem)', 
          letterSpacing: '-0.02em', 
          fontFamily: "'Playfair Display', serif", 
          marginTop: '-16px',
          marginBottom: '20px',
          opacity: isCreated ? 1 : 0,
          transform: isCreated ? 'translateY(0)' : 'translateY(15px)',
          transition: 'opacity 1s ease 0.2s, transform 1s ease 0.2s',
          background: 'linear-gradient(110deg, #15766c 0%, #1a9488 40%, #6be3d5 50%, #1a9488 60%, #15766c 100%)',
          backgroundSize: '200% auto',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          animation: 'textShimmer 4s linear infinite',
          filter: 'drop-shadow(0 4px 12px rgba(0, 0, 0, 0.08))'
        }}>
          Selaura
        </span>
        
        {/* Caption */}
        <span style={{ 
          fontWeight: 500, 
          fontSize: 'clamp(1.1rem, 3.5vw, 1.3rem)', 
          letterSpacing: '0.02em', 
          color: '#1a9488', 
          fontFamily: "'Playfair Display', serif", 
          fontStyle: 'italic',
          lineHeight: '1.4',
          opacity: isCreated ? 1 : 0,
          transform: isCreated ? 'translateY(0)' : 'translateY(15px)',
          transition: 'opacity 1.5s ease 1s, transform 1.5s ease 1s'
        }}>
          "{quote}"
        </span>
      </div>
    </div>
  );
}
