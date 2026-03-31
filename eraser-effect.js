window.addEventListener('load', () => {
    const canvas = document.getElementById('eraser-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const video = document.querySelector('.hero-video');

    let cw, ch;
    
    // Grid Setup for Erosion Math
    const PIXEL_SCALE = 12; // Controls block size of the eraser pixels
    let gridW, gridH, totalPixels;
    let grid = new Uint8Array(0);
    
    let offcanvas = document.createElement('canvas');
    let offctx = offcanvas.getContext('2d', { willReadFrequently: true });
    let imgData;

    let wipedCount = 0;
    let erosionActive = false;
    let frameCount = 0;

    function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        cw = rect.width;
        ch = rect.height;
        canvas.width = cw;
        canvas.height = ch;
        
        gridW = Math.ceil(cw / PIXEL_SCALE);
        gridH = Math.ceil(ch / PIXEL_SCALE);
        totalPixels = gridW * gridH;
        
        let newGrid = new Uint8Array(totalPixels);
        newGrid.fill(1); // 1 = solid, 0 = wiped
        
        grid = newGrid;
        
        offcanvas.width = gridW;
        offcanvas.height = gridH;
        imgData = offctx.createImageData(gridW, gridH);
        
        wipedCount = 0;
        erosionActive = false;
    }
    
    window.addEventListener('resize', resize);
    resize();

    // Mouse Eraser Interaction
    let mouse = { x: -1000, y: -1000 };
    
    canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
        if (!erosionActive) {
            eraseCircle(mouse.x, mouse.y, 80); // Brush size
        }
    });

    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches[0];
        mouse.x = touch.clientX - rect.left;
        mouse.y = touch.clientY - rect.top;
        if (!erosionActive) {
            eraseCircle(mouse.x, mouse.y, 80);
        }
    }, {passive: false});

    canvas.addEventListener('mouseleave', () => {
        mouse.x = -1000;
        mouse.y = -1000;
    });

    function eraseCircle(px, py, radius) {
        let rGrid = Math.ceil(radius / PIXEL_SCALE);
        let gx = Math.floor(px / PIXEL_SCALE);
        let gy = Math.floor(py / PIXEL_SCALE);
        
        for (let y = -rGrid; y <= rGrid; y++) {
            for (let x = -rGrid; x <= rGrid; x++) {
                if (x*x + y*y <= rGrid*rGrid) {
                    let nx = gx + x;
                    let ny = gy + y;
                    if (nx >= 0 && nx < gridW && ny >= 0 && ny < gridH) {
                        let idx = ny * gridW + nx;
                        if (grid[idx] === 1) {
                            grid[idx] = 0;
                            wipedCount++;
                        }
                    }
                }
            }
        }
    }

    // Edge Tracking Function (Cellular Automaton Decay)
    function runErosionStep() {
        let changed = false;
        // Mark borders (1 adjacent to 0)
        for (let y = 0; y < gridH; y++) {
            for (let x = 0; x < gridW; x++) {
                let idx = y * gridW + x;
                if (grid[idx] === 1) {
                    if (
                        (x > 0 && grid[idx - 1] === 0) ||
                        (x < gridW - 1 && grid[idx + 1] === 0) ||
                        (y > 0 && grid[idx - gridW] === 0) ||
                        (y < gridH - 1 && grid[idx + gridW] === 0)
                    ) {
                        grid[idx] = 2; // Marked for destruction
                        changed = true;
                    }
                }
            }
        }
        
        // Execute destruction and update tracker
        if (changed) {
            for (let i = 0; i < totalPixels; i++) {
                if (grid[i] === 2) {
                    grid[i] = 0;
                    wipedCount++;
                }
            }
        } else {
            // Failsafe: if entirely disconnected specks remain, force random collapse
            if (wipedCount < totalPixels) {
                 for (let i = 0; i < totalPixels; i++) {
                    if (grid[i] === 1 && Math.random() > 0.8) {
                        grid[i] = 0;
                        wipedCount++;
                    }
                }
            }
        }
    }

    function drawLoop() {
        ctx.clearRect(0, 0, cw, ch);
        
        // 65% area vanished triggers the systematic Edge Destruction
        if (!erosionActive && (wipedCount / totalPixels) >= 0.65) {
            erosionActive = true;
        }

        if (erosionActive) {
            // Erode slowly across frames for visual pacing
            if (frameCount % 3 === 0) {
                runErosionStep();
            }
        }
        frameCount++;

        // 1. Draw static background
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#A9B494'; // sage green
        ctx.fillRect(0, 0, cw, ch);
        
        // 2. Map Video precisely to the canvas bounds (object-fit cover)
        if (video && video.readyState >= 2 && !video.paused) {
            let vRatio = video.videoWidth / video.videoHeight;
            let cRatio = cw / ch;
            let renderW, renderH, renderX = 0, renderY = 0;
            
            if (vRatio > cRatio) {
                renderH = ch; renderW = ch * vRatio;
                renderX = (cw - renderW) / 2;
            } else {
                renderW = cw; renderH = cw / vRatio;
                renderY = (ch - renderH) / 2;
            }
            ctx.drawImage(video, renderX, renderY, renderW, renderH);
        }

        // 3. Apply Gradient Mask Layer
        ctx.globalCompositeOperation = 'multiply';
        let gradient = ctx.createLinearGradient(0, 0, cw, ch);
        gradient.addColorStop(0, 'rgba(88, 112, 66, 0.4)');
        gradient.addColorStop(1, 'rgba(58, 134, 255, 0.2)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, cw, ch);

        // 4. Trace the Placeholder Architecture
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.strokeStyle = 'rgba(250, 247, 230, 0.3)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(20, 20, cw - 40, ch - 40, 10);
        else ctx.rect(20, 20, cw - 40, ch - 40); // Native fallback
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.font = "700 16px 'Inter Tight', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(250, 247, 230, 0.6)";
        if(ctx.letterSpacing !== undefined) {
             ctx.letterSpacing = "0.1em";
        }
        ctx.fillText("[ FUTURE 3D OBJECT CONTAINER ]", cw / 2, ch / 2);

        // 5. Render Pixel Deletion Mask dynamically from boolean tracking grid
        let data = imgData.data;
        for (let i = 0; i < totalPixels; i++) {
            let offset = i * 4;
            if (grid[i] === 0) {
                // An erased grid block becomes BLACK & VISIBLE on the offcanvas
                data[offset] = 0;
                data[offset+1] = 0;
                data[offset+2] = 0;
                data[offset+3] = 255;
            } else {
                // A solid block remains transparent on the offcanvas tracking mask
                data[offset+3] = 0;
            }
        }
        
        // Finalize deletion composite
        offctx.putImageData(imgData, 0, 0);
        
        ctx.globalCompositeOperation = 'destination-out';
        ctx.imageSmoothingEnabled = false; // Rigid data-pixelation scaling overrides AA
        ctx.drawImage(offcanvas, 0, 0, cw, ch);

        // Continue running the engine at 60fps locking
        requestAnimationFrame(drawLoop);
    }
    
    // Boot sequence for synchronization
    setTimeout(() => {
        requestAnimationFrame(drawLoop);
    }, 150);
});
