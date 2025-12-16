export class Edge {
    constructor(id, sourceId, targetId, color) {
        this.id = id;
        this.sourceId = sourceId;
        this.targetId = targetId;
        this.color = color;
    }

    draw(ctx, sourceNode, targetNode) {
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sourceNode.x, sourceNode.y);
        ctx.lineTo(targetNode.x, targetNode.y);
        ctx.stroke();
        
        // Draw arrow
        this.drawArrow(ctx, sourceNode.x, sourceNode.y, targetNode.x, targetNode.y, this.color, targetNode.radius);
    }

    drawArrow(ctx, fromX, fromY, toX, toY, color, targetRadius) {
        const headlen = 10;
        const angle = Math.atan2(toY - fromY, toX - fromX);
        
        // Calculate arrow position (at edge of target node)
        const arrowX = toX - Math.cos(angle) * targetRadius;
        const arrowY = toY - Math.sin(angle) * targetRadius;
        
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(arrowX, arrowY);
        ctx.lineTo(arrowX - headlen * Math.cos(angle - Math.PI / 6), arrowY - headlen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(arrowX - headlen * Math.cos(angle + Math.PI / 6), arrowY - headlen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
    }
}

