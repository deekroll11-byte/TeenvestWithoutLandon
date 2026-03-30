// --- 1. Custom Cursor & Magnetic Elements Logic ---
const cursor = document.getElementById('custom-cursor');
let mouseX = 0, mouseY = 0;
let cursorX = 0, cursorY = 0;

// Cursor Follower Loop
function updateCursor() {
    // easing for the custom cursor to trail slightly behind the real mouse
    cursorX += (mouseX - cursorX) * 0.15;
    cursorY += (mouseY - cursorY) * 0.15;
    
    cursor.style.transform = `translate(${cursorX}px, ${cursorY}px)`;
    requestAnimationFrame(updateCursor);
}
requestAnimationFrame(updateCursor);

document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (cursor.style.opacity === "0" || cursor.style.opacity === "") {
        cursor.style.opacity = "1";
    }
});

// Magnetic Elements
const magneticElements = document.querySelectorAll('.magnetic-element');

magneticElements.forEach((el) => {
    el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        // Calculate distance from center of element
        const x = (e.clientX - rect.left) - rect.width / 2;
        const y = (e.clientY - rect.top) - rect.height / 2;
        
        // Strength attribute
        const strength = el.getAttribute('data-strength') || 15;
        
        // Move element slightly toward cursor
        el.style.transform = `translate(${x / strength}px, ${y / strength}px)`;
    });

    el.addEventListener('mouseleave', () => {
        // Reset transform smoothly
        el.style.transform = `translate(0px, 0px)`;
    });
});

// Cursor Hover States
const hoverTargets = document.querySelectorAll('a, button, .magnetic-hover-card');
hoverTargets.forEach((target) => {
    target.addEventListener('mouseenter', () => {
        document.body.classList.add('hovering');
    });
    target.addEventListener('mouseleave', () => {
        document.body.classList.remove('hovering');
    });
});


// --- 2. The "Learning Tune" Scroll Engine ---
// We map the window scroll position to a CSS variable to allow raw CSS to handle animations (60fps constraint)
function updateScrollVariables() {
    // Calculate percentage scrolled relative to total scrollable height
    const scrollY = window.scrollY;
    const documentHeight = document.documentElement.scrollHeight - window.innerHeight;
    
    // Safety check if no scroll
    const scrollPercent = documentHeight > 0 ? (scrollY / documentHeight) : 0;

    // We can also calculate a raw scroll amount limited to Hero Section for the parallax
    const heroHeight = document.getElementById('hero').offsetHeight;
    let heroScrollRatio = Math.min(scrollY / heroHeight, 1);
    
    // Set variables on :root
    document.documentElement.style.setProperty('--scroll', heroScrollRatio.toFixed(4));
    document.documentElement.style.setProperty('--scroll-percent', scrollPercent.toFixed(4));
    
    requestAnimationFrame(updateScrollVariables);
}
requestAnimationFrame(updateScrollVariables);


// --- 3. Split-Text Growth Reveal ---
// Wrap words and characters in spans for CSS animated appearance
function setupSplitText(selector) {
    const targets = document.querySelectorAll(selector);

    targets.forEach((target) => {
        // Simple word split, keeping '<br>' tags loosely considered (simplified logic)
        let html = target.innerHTML;
        // Strip out existing manual BRs so we can reconstruct purely on words if needed, 
        // OR process line by line. Here we do an innerText replacement for simplicity,
        // but since we have <br> in the HTML, let's split by node or specifically replace.
        
        // Replace <br> with a token
        html = html.replace(/<br\s*[\/]?>/gi, "::BR::");
        
        const words = html.split(' ').filter(w => w.length > 0);
        let newHtml = '';

        words.forEach((word) => {
            if (word.includes('::BR::')) {
                const parts = word.split('::BR::');
                parts.forEach((p, index) => {
                    if (p.length > 0) {
                        newHtml += wrapCharactersInWord(p) + ' ';
                    }
                    if (index < parts.length - 1) {
                        newHtml += '<br>';
                    }
                });
            } else {
                newHtml += wrapCharactersInWord(word) + ' ';
            }
        });

        target.innerHTML = newHtml;
    });
}

function wrapCharactersInWord(word) {
    // Wraps the word in a span, and each character in an inner span
    const chars = word.split('').map(char => `<span class="char-span">${char}</span>`).join('');
    return `<span class="word-span">${chars}</span>`;
}

// Setup the split text targets
setupSplitText('.split-text-target');

// Trigger Entrance Animations Sequence when loaded
window.addEventListener('load', () => {
    // Give minimal time for font-render before calculating layout (reduces CLS risks)
    setTimeout(() => {
        const words = document.querySelectorAll('.hero-title .word-span');
        
        // Staggered word/char entrance
        words.forEach((word, wordIndex) => {
            setTimeout(() => {
                word.classList.add('is-visible');
                
                // Add delays to underlying char-spans based on letter count
                const chars = word.querySelectorAll('.char-span');
                chars.forEach((char, charIndex) => {
                    char.style.transitionDelay = `${(wordIndex * 0.1) + (charIndex * 0.03)}s`;
                });
                
            }, 100);
        });
        
        // Trigger generic split-texts later on (e.g. section title via observer)
    }, 150);
});

// Intersection Observer for Scroll-in animations
const observerOptions = {
    threshold: 0.1,
    rootMargin: "0px 0px -100px 0px"
};

const entranceObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            // Check if it's a split text element
            if (entry.target.classList.contains('split-text-target')) {
                const words = entry.target.querySelectorAll('.word-span');
                words.forEach((word, wordIndex) => {
                    word.classList.add('is-visible');
                    const chars = word.querySelectorAll('.char-span');
                    chars.forEach((char, charIndex) => {
                        char.style.transitionDelay = `${(charIndex * 0.03)}s`;
                    });
                });
            }
            entranceObserver.unobserve(entry.target);
        }
    });
}, observerOptions);

document.querySelectorAll('.split-text-target:not(.hero-title)').forEach(el => {
    entranceObserver.observe(el);
});
