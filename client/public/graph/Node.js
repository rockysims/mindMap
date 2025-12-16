import { TextUtils } from './TextUtils.js';

export class Node {
    constructor(id, label, x, y, radius, color, isPrimary, distance, fixed = false) {
        this.id = id;
        this.label = label;
        this.x = x;
        this.y = y;
        this.vx = 0; // Velocity X
        this.vy = 0; // Velocity Y
        this.radius = radius;
        this.color = color;
        this.isPrimary = isPrimary;
        this.distance = distance;
        this.fixed = fixed;
        this.isEditing = false; // New property for in-place editing
        this.tempLabel = label; // Temporary label during editing
        
        // Animation properties for smooth resizing
        this.targetRadius = radius; // Target radius for animation
        this.animationSpeed = 0.15; // Animation interpolation speed (0-1)
        this.isAnimating = false; // Whether this node is currently animating

        this.targetX = x; // Target X for position animation
        this.targetY = y; // Target Y for position animation
        this.isAnimatingPosition = false; // Whether this node is currently animating its position
        this.settled = false; // New property to indicate if the node has settled
        
        if (fixed) {
            this.fx = x;
            this.fy = y;
        }
    }

    startEditing() {
        this.isEditing = true;
        this.tempLabel = this.label;
    }

    finishEditing(newLabel = null) {
        this.isEditing = false;
        if (newLabel !== null && newLabel.trim() !== '') {
            this.label = newLabel.trim();
        }
        this.tempLabel = this.label;
    }

    cancelEditing() {
        this.isEditing = false;
        this.tempLabel = this.label;
    }

    // Animation methods
    setTargetRadius(newRadius) {
        this.targetRadius = newRadius;
        this.isAnimating = Math.abs(this.radius - this.targetRadius) > 0.1;
    }

    updateAnimation() {
        if (this.isAnimating) {
            // Interpolate towards target radius
            const diff = this.targetRadius - this.radius;
            this.radius += diff * this.animationSpeed;
            
            // Stop animating when close enough to target
            if (Math.abs(diff) < 0.1) {
                this.radius = this.targetRadius;
                this.isAnimating = false;
            }
        }

        if (this.isAnimatingPosition) {
            const dx = this.targetX - this.x;
            const dy = this.targetY - this.y;
            this.x += dx * this.animationSpeed;
            this.y += dy * this.animationSpeed;

            if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) {
                this.x = this.targetX;
                this.y = this.targetY;
                this.isAnimatingPosition = false;
                // Restore fixed status if it was originally fixed
                // Restore fixed status if it was originally fixed and this node is the primary node
                // This ensures the primary node remains fixed after its animation to the center
                if (this.id === 'root' && this.fx !== undefined && this.fy !== undefined) {
                    this.fixed = true;
                }
            }
        }
    }

    setTargetPosition(x, y) {
        this.targetX = x;
        this.targetY = y;
        this.isAnimatingPosition = Math.abs(this.x - this.targetX) > 0.1 || Math.abs(this.y - this.targetY) > 0.1;
    }

    draw(ctx) {
        // Draw node circle
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, 2 * Math.PI);
        ctx.fill();
        
        // Draw border (thicker for primary node, different color when editing)
        if (this.isEditing) {
            ctx.strokeStyle = '#007bff'; // Blue border when editing
            ctx.lineWidth = 3;
        } else {
            ctx.strokeStyle = this.isPrimary ? '#ff6b6b' : '#333';
            ctx.lineWidth = this.isPrimary ? 4 : 2;
        }
        ctx.stroke();
        
        // Draw label (only if not editing - input field will be rendered separately)
        if (!this.isEditing) {
            // Wrap text into multiple lines
            const lines = TextUtils.wrapText(this.label, 3);
            
            // Calculate font size based on radius and distance
            const fontSize = TextUtils.calculateFontSize(this.radius, this.distance);
            
            // Calculate maximum text width (80% of node diameter to leave some padding)
            const maxTextWidth = this.radius * 2 * 0.8;
            
            // Draw multi-line text
            TextUtils.drawMultiLineText(ctx, lines, this.x, this.y, fontSize, '#fff', maxTextWidth);
        }
    }
}

