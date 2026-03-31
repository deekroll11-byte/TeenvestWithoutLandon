window.addEventListener('load', () => {
    const mainCanvas = document.getElementById('trail-effect-canvas');
    if (!mainCanvas) return;
    const ctx = mainCanvas.getContext('2d', { willReadFrequently: true });
    
    let isReady = false;
    let pixelatedCanvasBg = document.createElement('canvas'); 
    let maskCanvas = document.createElement('canvas'); 
    let maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
    
    // Config Options
    const PIXEL_SCALE = 6; 
    const TRAIL_LIFETIME = 700; 
    const EFFECT_RADIUS = 5; // Smaller overall area coverage

    let trailPoints = [];
    let mouse = { x: -1000, y: -1000 };
    
    document.addEventListener('mousemove', (e) => {
        const now = performance.now();
        if (mouse.x !== -1000) {
            let dx = e.clientX - mouse.x;
            let dy = e.clientY - mouse.y;
            let dist = Math.sqrt(dx*dx + dy*dy);
            
            // Interpolating more smoothly guarantees thick trails don't have gaps when moving the mouse fast
            let steps = Math.max(1, Math.floor(dist / PIXEL_SCALE));
            for(let i=1; i<=steps; i++) {
                trailPoints.push({
                    x: mouse.x + dx * (i/steps),
                    y: mouse.y + dy * (i/steps),
                    time: now
                });
            }
        } else {
            trailPoints.push({ x: e.clientX, y: e.clientY, time: now });
        }
        mouse.x = e.clientX;
        mouse.y = e.clientY;
    });

    function resize() {
        mainCanvas.width = window.innerWidth;
        mainCanvas.height = window.innerHeight;
        maskCanvas.width = window.innerWidth;
        maskCanvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    setTimeout(() => {
        captureAndPixelate();
    }, 1500);

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            isReady = false;
            captureAndPixelate();
        }, 600);
    });

    function captureAndPixelate() {
        mainCanvas.style.display = 'none';
        
        const targetText = document.querySelector('.hero-title');
        if (!targetText) return;

        const rect = targetText.getBoundingClientRect();
        const offsetX = rect.left + window.scrollX;
        const offsetY = rect.top + window.scrollY;

        html2canvas(targetText, {
            backgroundColor: null, // Forces a perfectly transparent background!
            scale: 1 
        }).then(capturedCanvas => {
            mainCanvas.style.display = 'block';
            
            const w = capturedCanvas.width;
            const h = capturedCanvas.height;
            
            const temp = document.createElement('canvas');
            temp.width = Math.ceil(w / PIXEL_SCALE);
            temp.height = Math.ceil(h / PIXEL_SCALE);
            const tCtx = temp.getContext('2d');
            tCtx.drawImage(capturedCanvas, 0, 0, temp.width, temp.height);
            
            // Set the master background to the full document size
            pixelatedCanvasBg.width = document.documentElement.scrollWidth || window.innerWidth;
            pixelatedCanvasBg.height = document.documentElement.scrollHeight || window.innerHeight;
            const pCtx = pixelatedCanvasBg.getContext('2d');
            
            // Keep background transparent, ONLY draw the pixelated text exactly where it lives!
            pCtx.clearRect(0, 0, pixelatedCanvasBg.width, pixelatedCanvasBg.height);
            pCtx.imageSmoothingEnabled = false;
            pCtx.drawImage(temp, 0, 0, temp.width, temp.height, offsetX, offsetY, w, h);
            
            if (!isReady) {
                isReady = true;
                requestAnimationFrame(drawLoop);
            }
        }).catch(err => {
            console.error("Failed to render layer:", err);
            mainCanvas.style.display = 'block';
        });
    }

    function drawLoop(now) {
        if(!isReady) return;
        
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        
        maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
        maskCtx.globalCompositeOperation = 'source-over';
        maskCtx.fillStyle = 'white';

        trailPoints = trailPoints.filter(pt => now - pt.time < TRAIL_LIFETIME);
        
        for (let pt of trailPoints) {
            let ageRatio = (now - pt.time) / TRAIL_LIFETIME;
            
            // Generate the distinct "one layer at a time" disappearance
            // By utilizing Math.ceil, the radius mathematically shrinks in discrete blocky steps
            let stepTier = Math.ceil((1 - ageRatio) * EFFECT_RADIUS);
            
            if (stepTier <= 0) continue;

            // Draws a perfectly SMOOTH circular mask that dynamically drops radius in discrete chunks!
            let trueRadius = stepTier * PIXEL_SCALE;

            maskCtx.beginPath();
            maskCtx.arc(pt.x, pt.y, trueRadius, 0, Math.PI * 2);
            maskCtx.fill();
        }

        const sx = window.scrollX;
        const sy = window.scrollY;
        const sw = window.innerWidth;
        const sh = window.innerHeight;
        
        const maxScrollW = Math.min(sw, pixelatedCanvasBg.width - sx);
        const maxScrollH = Math.min(sh, pixelatedCanvasBg.height - sy);
        
        if (maxScrollW > 0 && maxScrollH > 0 && sx >= 0 && sy >= 0) {
            ctx.globalCompositeOperation = 'source-over';
            ctx.drawImage(pixelatedCanvasBg, 
                          sx, sy, maxScrollW, maxScrollH, 
                          0, 0, maxScrollW, maxScrollH);
        }
        
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(maskCanvas, 0, 0);

        requestAnimationFrame(drawLoop);
    }
});
