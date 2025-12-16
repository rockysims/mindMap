import { Node } from './Node.js';
import { Edge } from './Edge.js';
import { Physics } from './Physics.js';
import { EventHandler } from './EventHandler.js';
import { Renderer } from './Renderer.js';
import { ModalManager } from './ModalManager.js';
import { SaveLoadManager } from './SaveLoadManager.js';
import { TextUtils } from './TextUtils.js';

class GraphApp {
    constructor() {
        this.canvas = document.getElementById('graph-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Set canvas size
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        // Graph data
        this.nodes = [];
        this.edges = [];
        this.primaryNodeId = 'root';
        this.nodeCounter = 1;
        
        // Initialize modules
        this.physics = new Physics({
            repulsionStrength: 1000,
            attractionStrength: 0.1,
            damping: 0.9,
            minDistance: 50,
            maxForce: 10
        });
        
        this.renderer = new Renderer(this.canvas, this.ctx);
        this.eventHandler = new EventHandler(this.canvas, this);
        this.modalManager = new ModalManager(this);
        this.saveLoadManager = new SaveLoadManager(this);
        
        // Force-directed layout enabled
        this.forceEnabled = true;
        
        // Initialize with root node
        this.initializeGraph();
        
        // Set up control button listeners
        this.setupControlListeners();
        
        // Start render loop
        this.render();
    }
    
    resizeCanvas() {
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width * window.devicePixelRatio;
        this.canvas.height = rect.height * window.devicePixelRatio;
        this.ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';
    }
    
    initializeGraph() {
        // Create root node at center
        const centerX = this.canvas.clientWidth / 2;
        const centerY = this.canvas.clientHeight / 2;
        
        const rootNode = new Node(
            'root',
            'Root',
            centerX,
            centerY,
            60,
            '#666666',
            true,
            0,
            true // Set fixed to true for the root node initially
        );
        
        // Set initial target radius and position to match current
        rootNode.targetRadius = rootNode.radius;
        rootNode.targetX = rootNode.x;
        rootNode.targetY = rootNode.y;
        
        this.nodes.push(rootNode);
        
        this.updateNodeSizes();
    }
    
    setupControlListeners() {
        // Save button
        document.getElementById('save-btn').addEventListener('click', () => {
            if (this.saveGraph()) {
                this.showNotification('Graph saved successfully!', 'success');
            } else {
                this.showNotification('Failed to save graph', 'error');
            }
        });
        
        // Load button
        document.getElementById('load-btn').addEventListener('click', async () => {
            try {
                await this.loadGraph();
                this.showNotification('Graph loaded successfully!', 'success');
            } catch (error) {
                console.error('Load error:', error);
                this.showNotification('Failed to load graph', 'error');
            }
        });
        
        // Auto save button
        document.getElementById('autosave-btn').addEventListener('click', () => {
            if (this.autoSave()) {
                this.showNotification('Auto save completed!', 'success');
            } else {
                this.showNotification('Auto save failed', 'error');
            }
        });
        
        // Load auto save button
        document.getElementById('load-autosave-btn').addEventListener('click', async () => {
            try {
                if (this.hasAutoSave()) {
                    const result = await this.loadAutoSave();
                    if (result) {
                        this.showNotification('Auto save loaded!', 'success');
                    } else {
                        this.showNotification('Failed to load auto save', 'error');
                    }
                } else {
                    this.showNotification('No auto save found', 'info');
                }
            } catch (error) {
                console.error('Load auto save error:', error);
                this.showNotification('Failed to load auto save', 'error');
            }
        });
        
        // Update load auto save button state
        this.updateLoadAutoSaveButton();
    }
    
    updateLoadAutoSaveButton() {
        const button = document.getElementById('load-autosave-btn');
        if (this.hasAutoSave()) {
            button.disabled = false;
            const info = this.getAutoSaveInfo();
            if (info) {
                button.title = `Load Auto Save (${info.nodeCount} nodes, ${info.edgeCount} edges)`;
            }
        } else {
            button.disabled = true;
            button.title = 'No auto save available';
        }
    }
    
    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        
        // Add to DOM
        document.body.appendChild(notification);
        
        // Remove after 3 seconds
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }
    
    createNode(x, y) {
        const newNode = new Node(
            `node-${this.nodeCounter}`,
            `Node ${this.nodeCounter}`,
            x,
            y,
            60,
            '#666666',
            false,
            0
        );
        
        // Set initial target radius and position to match current
        newNode.targetRadius = newNode.radius;
        newNode.targetX = newNode.x;
        newNode.targetY = newNode.y;
        
        // Start new nodes in editing mode for immediate title editing
        newNode.startEditing();
        
        this.nodes.push(newNode);
        this.nodeCounter++;
        
        return newNode;
    }
    
    createEdge(sourceId, targetId) {
        // Check if edge already exists
        const existingEdge = this.edges.find(e => 
            (e.sourceId === sourceId && e.targetId === targetId) ||
            (e.sourceId === targetId && e.targetId === sourceId)
        );
        
        if (!existingEdge) {
            const newEdge = new Edge(
                `edge-${sourceId}-${targetId}`,
                sourceId,
                targetId,
                '#cccccc'
            );
            
            this.edges.push(newEdge);
            this.updateNodeSizes();
        }
    }
    
    setPrimaryNode(nodeId) {
        // Update the internal primaryNodeId
        this.primaryNodeId = nodeId;
        
        // Update isPrimary flags for rendering (border color)
        this.nodes.forEach(node => {
            node.isPrimary = node.id === this.primaryNodeId;
        });
        
        // Calculate new distances and trigger size animations
        this.animateNodeSizes();
        // Animate node positions to center the primary node
        this.animateNodePositions();
    }
    
    animateNodeSizes() {
        // Calculate distances from primary node using BFS
        const distances = {};
        const queue = [{ nodeId: this.primaryNodeId, distance: 0 }];
        const visited = new Set();
        
        while (queue.length > 0) {
            const { nodeId, distance } = queue.shift();
            
            if (visited.has(nodeId)) continue;
            visited.add(nodeId);
            distances[nodeId] = distance;
            
            // Find connected nodes
            const connectedEdges = this.edges.filter(e => e.sourceId === nodeId || e.targetId === nodeId);
            for (let edge of connectedEdges) {
                const neighborId = edge.sourceId === nodeId ? edge.targetId : edge.sourceId;
                if (!visited.has(neighborId)) {
                    queue.push({ nodeId: neighborId, distance: distance + 1 });
                }
            }
        }
        
        // Set target sizes for animation based on distance (0.5^D formula)
        for (let node of this.nodes) {
            const distance = distances[node.id] || 0;
            node.distance = distance;
            const newRadius = 60 * Math.pow(0.5, distance);
            node.setTargetRadius(newRadius);
        }
    }

    animateNodePositions() {
        const primaryNode = this.nodes.find(n => n.id === this.primaryNodeId);
        if (!primaryNode) return;

        const centerX = this.canvas.clientWidth / 2;
        const centerY = this.canvas.clientHeight / 2;

        // Store initial positions and fixed status for all nodes
        const initialPositions = new Map();
        this.nodes.forEach(node => {
            initialPositions.set(node.id, { x: node.x, y: node.y, fixed: node.fixed });
            // Temporarily unfix all nodes to allow animation
            node.fixed = false;
        });

        const offsetX = centerX - primaryNode.x;
        const offsetY = centerY - primaryNode.y;

        this.nodes.forEach(node => {
            const initial = initialPositions.get(node.id);
            node.setTargetPosition(initial.x + offsetX, initial.y + offsetY);
        });

        // After animation, restore fixed status
        // This will be handled in the updateAnimation of Node.js or a separate callback
        // For now, let's assume physics will handle it after animation completes.

    }
    
    findNodeAt(x, y) {
        for (let node of this.nodes) {
            const dx = x - node.x;
            const dy = y - node.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            if (distance <= node.radius) {
                return node;
            }
        }
        return null;
    }
    
    findEdgeAt(x, y) {
        const tolerance = 10;
        
        for (let edge of this.edges) {
            const sourceNode = this.nodes.find(n => n.id === edge.sourceId);
            const targetNode = this.nodes.find(n => n.id === edge.targetId);
            
            if (!sourceNode || !targetNode) continue;
            
            // Calculate distance from point to line segment
            const distance = this.distanceToLineSegment(x, y, sourceNode.x, sourceNode.y, targetNode.x, targetNode.y);
            
            if (distance <= tolerance) {
                return edge;
            }
        }
        return null;
    }
    
    distanceToLineSegment(px, py, x1, y1, x2, y2) {
        const A = px - x1;
        const B = py - y1;
        const C = x2 - x1;
        const D = y2 - y1;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        
        if (lenSq === 0) return Math.sqrt(A * A + B * B);
        
        let param = dot / lenSq;
        
        if (param < 0) {
            return Math.sqrt(A * A + B * B);
        } else if (param > 1) {
            const E = px - x2;
            const F = py - y2;
            return Math.sqrt(E * E + F * F);
        } else {
            const projX = x1 + param * C;
            const projY = y1 + param * D;
            const G = px - projX;
            const H = py - projY;
            return Math.sqrt(G * G + H * H);
        }
    }
    
    updateNodeSizes() {
        // Calculate distances from primary node using BFS
        const distances = {};
        const queue = [{ nodeId: this.primaryNodeId, distance: 0 }];
        const visited = new Set();
        
        while (queue.length > 0) {
            const { nodeId, distance } = queue.shift();
            
            if (visited.has(nodeId)) continue;
            visited.add(nodeId);
            distances[nodeId] = distance;
            
            // Find connected nodes
            const connectedEdges = this.edges.filter(e => e.sourceId === nodeId || e.targetId === nodeId);
            for (let edge of connectedEdges) {
                const neighborId = edge.sourceId === nodeId ? edge.targetId : edge.sourceId;
                if (!visited.has(neighborId)) {
                    queue.push({ nodeId: neighborId, distance: distance + 1 });
                }
            }
        }
        
        // Update node sizes based on distance (0.5^D formula)
        for (let node of this.nodes) {
            const distance = distances[node.id] || 0;
            node.distance = distance;
            node.radius = 60 * Math.pow(0.5, distance);
            node.isPrimary = node.id === this.primaryNodeId;
        }
        

    }
    
    centerPrimaryNode() {
        // This method is no longer used for direct centering. 
        // Position animations are handled by animateNodePositions.
    }
    
    // Modal methods - delegate to ModalManager
    openNodeModal(node) {
        this.modalManager.openNodeModal(node);
    }
    
    openEdgeModal(edge) {
        this.modalManager.openEdgeModal(edge);
    }
    
    // Orphan detection methods
    findAllOrphanedNodesAfterNodeDeletion(nodeIdToDelete) {
        const tempNodes = this.nodes.filter(n => n.id !== nodeIdToDelete);
        const tempEdges = this.edges.filter(e => e.sourceId !== nodeIdToDelete && e.targetId !== nodeIdToDelete);
        return this.findAllOrphanedNodes(tempNodes, tempEdges);
    }

    findAllOrphanedNodesAfterEdgeDeletion(edgeIdToDelete) {
        const tempNodes = [...this.nodes]; // Copy all nodes
        const tempEdges = this.edges.filter(e => e.id !== edgeIdToDelete);
        return this.findAllOrphanedNodes(tempNodes, tempEdges);
    }

    findAllOrphanedNodes(nodesToCheck, edgesToCheck) {
        const orphaned = [];
        const connectedNodes = new Set();

        // Build adjacency list for the graph after potential deletion
        const adjacencyList = new Map();
        nodesToCheck.forEach(node => adjacencyList.set(node.id, []));
        edgesToCheck.forEach(edge => {
            adjacencyList.get(edge.sourceId)?.push(edge.targetId);
            adjacencyList.get(edge.targetId)?.push(edge.sourceId);
        });

        // Perform BFS/DFS to find all reachable nodes from the primary node
        const reachableNodes = new Set();
        const queue = [];

        // Start BFS from the primary node if it exists and is not being deleted
        const primaryNodeExists = nodesToCheck.some(n => n.id === this.primaryNodeId);
        if (this.primaryNodeId && primaryNodeExists) {
            queue.push(this.primaryNodeId);
            reachableNodes.add(this.primaryNodeId);
        }

        let head = 0;
        while(head < queue.length) {
            const currentId = queue[head++];
            for (const neighborId of adjacencyList.get(currentId) || []) {
                if (!reachableNodes.has(neighborId)) {
                    reachableNodes.add(neighborId);
                    queue.push(neighborId);
                }
            }
        }

        // Any node in nodesToCheck that is not reachable from the primary node is orphaned
        for (const node of nodesToCheck) {
            if (!reachableNodes.has(node.id)) {
                orphaned.push(node);
            }
        }
        return orphaned;
    }
    
    render() {
        // Update node animations (size and position)
        this.nodes.forEach(node => node.updateAnimation());
        
        // Apply physics forces if enabled
        if (this.forceEnabled) {
            this.physics.applyForces(this.nodes, this.edges, this.canvas.clientWidth, this.canvas.clientHeight);
        }
        
        // Render the graph
        const tempConnection = this.eventHandler.getTempConnection();
        this.renderer.render(this.nodes, this.edges, tempConnection);
        
        // Handle input field events for in-place editing
        this.handleEditingInputEvents();
        
        // Continue animation loop
        requestAnimationFrame(() => this.render());
    }

    handleEditingInputEvents() {
        const input = this.renderer.getEditingInput();
        const editingNode = this.renderer.getEditingNode();
        
        if (input && editingNode && !input.hasEventListeners) {
            // Mark that we've added event listeners to prevent duplicates
            input.hasEventListeners = true;
            
            // Handle Enter key to confirm
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.finishNodeEditing(input.value);
                } else if (e.key === 'Escape') {
                    e.preventDefault();
                    this.cancelNodeEditing();
                }
            });
            
            // Handle blur (clicking away) to confirm
            input.addEventListener('blur', () => {
                this.finishNodeEditing(input.value);
            });
            
            // Prevent canvas events when clicking on input
            input.addEventListener('mousedown', (e) => {
                e.stopPropagation();
            });
            
            input.addEventListener('click', (e) => {
                e.stopPropagation();
            });
        }
    }

    finishNodeEditing(newLabel) {
        const editingNode = this.renderer.getEditingNode();
        if (editingNode) {
            editingNode.finishEditing(newLabel);
            this.renderer.removeEditingInput();
            this.updateNodeSizes(); // Recalculate sizes in case primary node changed
        }
    }

    cancelNodeEditing() {
        const editingNode = this.renderer.getEditingNode();
        if (editingNode) {
            editingNode.cancelEditing();
            this.renderer.removeEditingInput();
        }
    }

    // Save/Load methods - delegate to SaveLoadManager
    saveGraph(filename = null) {
        return this.saveLoadManager.saveToFile(filename);
    }

    loadGraph() {
        return this.saveLoadManager.loadFromFile();
    }

    autoSave() {
        return this.saveLoadManager.saveToLocalStorage();
    }

    loadAutoSave() {
        return this.saveLoadManager.loadFromLocalStorage();
    }

    hasAutoSave() {
        return this.saveLoadManager.hasAutosave();
    }

    getAutoSaveInfo() {
        return this.saveLoadManager.getAutosaveInfo();
    }

    clearAutoSave() {
        this.saveLoadManager.clearAutosave();
    }

    // Static methods to get class references for SaveLoadManager
    static getNodeClass() {
        return Node;
    }

    static getEdgeClass() {
        return Edge;
    }
}

// Initialize the application when the page loads
function initializeApp() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.graphApp = new GraphApp(); // Expose to window for debugging
        });
    } else {
        // DOM is already ready
        window.graphApp = new GraphApp(); // Expose to window for debugging
    }
}

// Initialize immediately
initializeApp();

