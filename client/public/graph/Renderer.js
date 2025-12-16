import { TextUtils } from './TextUtils.js';

export class Renderer {
    constructor(canvas, ctx) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.editingInput = null; // Reference to the current editing input element
        this.editingNode = null; // Reference to the node being edited
    }

    clear() {
        this.ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    }

    drawEdges(edges, nodes) {
        for (let edge of edges) {
            const sourceNode = nodes.find(n => n.id === edge.sourceId);
            const targetNode = nodes.find(n => n.id === edge.targetId);
            
            if (sourceNode && targetNode) {
                edge.draw(this.ctx, sourceNode, targetNode);
            }
        }
    }

    drawNodes(nodes) {
        for (let node of nodes) {
            node.draw(this.ctx);
        }
    }

    drawTempConnection(tempConnection, nodes) {
        if (!tempConnection) return;
        
        const startNode = tempConnection.startNode;
        const currentPos = tempConnection.currentPos;
        
        // Draw temporary line
        this.ctx.strokeStyle = '#999';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([5, 5]);
        this.ctx.beginPath();
        this.ctx.moveTo(startNode.x, startNode.y);
        this.ctx.lineTo(currentPos.x, currentPos.y);
        this.ctx.stroke();
        this.ctx.setLineDash([]);
        
        // Draw temporary node at cursor if not over existing node
        const targetNode = this.findNodeAt(currentPos.x, currentPos.y, nodes);
        if (!targetNode) {
            this.ctx.fillStyle = '#ccc';
            this.ctx.strokeStyle = '#999';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(currentPos.x, currentPos.y, 20, 0, 2 * Math.PI);
            this.ctx.fill();
            this.ctx.stroke();
        }
    }

    findNodeAt(x, y, nodes) {
        for (let node of nodes) {
            const dx = x - node.x;
            const dy = y - node.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance <= node.radius) {
                return node;
            }
        }
        return null;
    }

    createEditingInput(node) {
        // Remove any existing input
        this.removeEditingInput();

        // Create input element
        const input = document.createElement('input');
        input.type = 'text';
        input.value = node.tempLabel;
        input.className = 'node-editing-input';
        
        // Position the input over the node
        const rect = this.canvas.getBoundingClientRect();
        const fontSize = TextUtils.calculateFontSize(node.radius, node.distance);
        
        input.style.position = 'absolute';
        input.style.left = `${rect.left + node.x - 40}px`; // Center the input (assuming ~80px width)
        input.style.top = `${rect.top + node.y - fontSize/2}px`;
        input.style.width = '80px';
        input.style.height = `${fontSize + 4}px`;
        input.style.fontSize = `${fontSize}px`;
        input.style.textAlign = 'center';
        input.style.border = '2px solid #007bff';
        input.style.borderRadius = '4px';
        input.style.background = 'rgba(255, 255, 255, 0.95)';
        input.style.color = '#333';
        input.style.outline = 'none';
        input.style.zIndex = '1000';
        input.style.fontFamily = 'Arial, sans-serif';
        
        // Add to DOM
        document.body.appendChild(input);
        
        // Focus and select all text
        input.focus();
        input.select();
        
        // Store references
        this.editingInput = input;
        this.editingNode = node;
        
        return input;
    }

    removeEditingInput() {
        if (this.editingInput) {
            this.editingInput.remove();
            this.editingInput = null;
            this.editingNode = null;
        }
    }

    updateEditingInputPosition() {
        if (this.editingInput && this.editingNode) {
            const rect = this.canvas.getBoundingClientRect();
            const fontSize = TextUtils.calculateFontSize(this.editingNode.radius, this.editingNode.distance);
            
            this.editingInput.style.left = `${rect.left + this.editingNode.x - 40}px`;
            this.editingInput.style.top = `${rect.top + this.editingNode.y - fontSize/2}px`;
            this.editingInput.style.fontSize = `${fontSize}px`;
            this.editingInput.style.height = `${fontSize + 4}px`;
        }
    }

    getEditingInput() {
        return this.editingInput;
    }

    getEditingNode() {
        return this.editingNode;
    }

    render(nodes, edges, tempConnection) {
        this.clear();
        this.drawEdges(edges, nodes);
        this.drawNodes(nodes);
        this.drawTempConnection(tempConnection, nodes);
        
        // Handle editing input for nodes
        for (let node of nodes) {
            if (node.isEditing && (!this.editingNode || this.editingNode.id !== node.id)) {
                // Node started editing
                this.createEditingInput(node);
            } else if (!node.isEditing && this.editingNode && this.editingNode.id === node.id) {
                // Node stopped editing
                this.removeEditingInput();
            }
        }
        
        // Update input position if node moved
        this.updateEditingInputPosition();
    }
}

