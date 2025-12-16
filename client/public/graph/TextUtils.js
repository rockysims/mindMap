export class TextUtils {
    /**
     * Wraps text into multiple lines with balanced character count
     * @param {string} text - The text to wrap
     * @param {number} maxLines - Maximum number of lines (default: 3)
     * @returns {string[]} Array of text lines
     */
    static wrapText(text, maxLines = 3) {
        if (!text || text.trim() === '') {
            return [''];
        }

        const words = text.trim().split(/\s+/);
        
        // If only one word or very short text, return as single line
        if (words.length === 1 || text.length <= 10) {
            return [text];
        }

        // If we can fit in one line reasonably, do so
        if (text.length <= 15) {
            return [text];
        }

        // Calculate target characters per line
        const totalChars = text.length;
        const targetCharsPerLine = Math.ceil(totalChars / Math.min(maxLines, Math.ceil(totalChars / 15)));

        const lines = [];
        let currentLine = '';
        
        for (let i = 0; i < words.length; i++) {
            const word = words[i];
            const testLine = currentLine ? `${currentLine} ${word}` : word;
            
            // Check if adding this word would exceed target length or if we're at max lines
            if (lines.length < maxLines - 1 && 
                currentLine && 
                testLine.length > targetCharsPerLine && 
                currentLine.length >= targetCharsPerLine * 0.6) {
                
                // Start new line
                lines.push(currentLine);
                currentLine = word;
            } else {
                currentLine = testLine;
            }
        }
        
        // Add the last line
        if (currentLine) {
            lines.push(currentLine);
        }

        // If we have more than maxLines, combine the last lines
        if (lines.length > maxLines) {
            const lastLines = lines.slice(maxLines - 1);
            lines.splice(maxLines - 1, lastLines.length, lastLines.join(' '));
        }

        return lines;
    }

    /**
     * Calculates the font size based on node radius and distance
     * @param {number} radius - Node radius
     * @param {number} distance - Distance from primary node
     * @returns {number} Font size in pixels
     */
    static calculateFontSize(radius, distance) {
        // Base font size scales with radius, with a minimum
        const baseFontSize = Math.max(8, radius * 0.25);
        
        // Apply distance scaling (same formula as node sizing)
        const scaledFontSize = baseFontSize * Math.pow(0.5, distance);
        
        // Ensure minimum readable size
        return Math.max(6, scaledFontSize);
    }

    /**
     * Calculates the line height based on font size
     * @param {number} fontSize - Font size in pixels
     * @returns {number} Line height in pixels
     */
    static calculateLineHeight(fontSize) {
        return fontSize * 1.2;
    }

    /**
     * Draws multi-line text centered within a circle
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {string[]} lines - Array of text lines
     * @param {number} x - Center X coordinate
     * @param {number} y - Center Y coordinate
     * @param {number} fontSize - Font size in pixels
     * @param {string} color - Text color
     * @param {number} maxWidth - Maximum width for text (optional)
     */
    static drawMultiLineText(ctx, lines, x, y, fontSize, color = '#fff', maxWidth = null) {
        if (!lines || lines.length === 0) return;

        ctx.fillStyle = color;
        ctx.font = `${fontSize}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const lineHeight = this.calculateLineHeight(fontSize);
        const totalHeight = lines.length * lineHeight;
        const startY = y - (totalHeight / 2) + (lineHeight / 2);

        lines.forEach((line, index) => {
            const lineY = startY + (index * lineHeight);
            
            if (maxWidth && ctx.measureText(line).width > maxWidth) {
                // If text is too wide, try to fit it by reducing font size slightly
                const originalFont = ctx.font;
                const reducedFontSize = fontSize * 0.9;
                ctx.font = `${reducedFontSize}px Arial`;
                ctx.fillText(line, x, lineY);
                ctx.font = originalFont;
            } else {
                ctx.fillText(line, x, lineY);
            }
        });
    }

    /**
     * Estimates the width of text for a given font size
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {string} text - Text to measure
     * @param {number} fontSize - Font size in pixels
     * @returns {number} Estimated width in pixels
     */
    static measureTextWidth(ctx, text, fontSize) {
        const originalFont = ctx.font;
        ctx.font = `${fontSize}px Arial`;
        const width = ctx.measureText(text).width;
        ctx.font = originalFont;
        return width;
    }
}
