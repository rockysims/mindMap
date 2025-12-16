export class EventHandler {
    constructor(canvas, graphApp) {
        this.canvas = canvas;
        this.graphApp = graphApp;
        
        // Interaction state
        this.isDragging = false;
        this.dragStartNode = null;
        this.dragStartPos = null;
        this.isConnecting = false;
        this.tempConnection = null;
        this.dragTimeout = null;
        
        // Tap detection
        this.previousTapTime = 0;
        this.previousTapTarget = null;
        this.lastTapTime = 0;
        this.lastTapNode = null;
        this.lastTapEdge = null;
        
        // Long press detection for mobile
        this.longPressTimeout = null;
        this.longPressDelay = 500; // 500ms for long press
        this.isLongPress = false;
        
        this.setupEventListeners();
    }

    setupEventListeners() {
        // Mouse events
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        
        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));
        this.canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e));
        
        // Prevent context menu
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    handleMouseDown(e) {
        const pos = this.getMousePos(e);
        if (e.button === 0) { // Left click
            this.handlePointerDown(pos, e.timeStamp, 'left');
        } else if (e.button === 2) { // Right click
            this.handlePointerDown(pos, e.timeStamp, 'right');
        }
    }
    
    handleMouseMove(e) {
        const pos = this.getMousePos(e);
        this.handlePointerMove(pos);
    }
    
    handleMouseUp(e) {
        const pos = this.getMousePos(e);
        this.handlePointerUp(pos, e.timeStamp);
    }
    
    handleTouchStart(e) {
        e.preventDefault();
        const pos = this.getTouchPos(e);
        const clickedNode = this.graphApp.findNodeAt(pos.x, pos.y);
        
        if (clickedNode) {
            // Start long press timer
            this.isLongPress = false;
            this.longPressTimeout = setTimeout(() => {
                this.isLongPress = true;
                this.handlePointerDown(pos, e.timeStamp, 'long-press');
            }, this.longPressDelay);
        }
        
        // Always call handlePointerDown for tap behavior
        this.handlePointerDown(pos, e.timeStamp, 'tap');
    }
    
    handleTouchMove(e) {
        e.preventDefault();
        const pos = this.getTouchPos(e);
        this.handlePointerMove(pos);
    }
    
    handleTouchEnd(e) {
        e.preventDefault();
        const pos = this.getTouchPos(e);
        
        // Clear long press timeout
        if (this.longPressTimeout) {
            clearTimeout(this.longPressTimeout);
            this.longPressTimeout = null;
        }
        
        // Only handle pointer up if it wasn't a long press
        if (!this.isLongPress) {
            this.handlePointerUp(pos, e.timeStamp);
        } else {
            // For long press, just end the drag
            this.graphApp.physics.endDrag();
            this.isDragging = false;
            this.isLongPress = false;
        }
    }

    handlePointerDown(pos, timeStamp, buttonType = 'left') {
        const clickedNode = this.graphApp.findNodeAt(pos.x, pos.y);
        const clickedEdge = this.graphApp.findEdgeAt(pos.x, pos.y);
        
        if (clickedNode) {
            this.dragStartNode = clickedNode;
            this.dragStartPos = { x: pos.x, y: pos.y };
            this.lastTapTime = timeStamp;
            this.lastTapNode = clickedNode;

            if (buttonType === 'left' || buttonType === 'tap') {
                // Left click or tap on node: potential edge connection
                this.dragTimeout = setTimeout(() => {
                    this.isConnecting = true;
                    this.tempConnection = {
                        startNode: clickedNode,
                        currentPos: pos
                    };
                }, 150); // Short delay to differentiate tap from drag
            } else if (buttonType === 'right' || buttonType === 'long-press') {
                // Right click or long press on node: initiate node drag
                this.isDragging = true;
                this.graphApp.physics.startDrag(clickedNode, pos.x, pos.y);
            }
        } else if (clickedEdge) {
            this.lastTapTime = timeStamp;
            this.lastTapEdge = clickedEdge;
        }
    }
    
    handlePointerMove(pos) {
        if (this.isConnecting && this.tempConnection) {
            this.tempConnection.currentPos = pos;
        } else if (this.isDragging && this.graphApp.physics.draggedNode) {
            this.graphApp.physics.drag(pos.x, pos.y);
        }
    }
    
    handlePointerUp(pos, timeStamp) {
        // Clear drag timeout
        if (this.dragTimeout) {
            clearTimeout(this.dragTimeout);
            this.dragTimeout = null;
        }
        
        if (this.isConnecting && this.dragStartNode) {
            this.handleConnectionEnd(pos);
        } else if (this.dragStartNode) {
            // Handle tap events
            this.handleTap(this.dragStartNode, timeStamp, 'node');
        } else if (this.lastTapEdge) {
            this.handleTap(this.lastTapEdge, timeStamp, 'edge');
        }
        
        // Reset drag state
        this.isDragging = false;
        this.isConnecting = false;
        this.dragStartNode = null;
        this.dragStartPos = null;
        this.tempConnection = null;
        this.lastTapEdge = null;
        this.graphApp.physics.endDrag();
    }

    handleConnectionEnd(pos) {
        const targetNode = this.graphApp.findNodeAt(pos.x, pos.y);
        
        if (targetNode && targetNode !== this.dragStartNode) {
            // Connect to existing node
            this.graphApp.createEdge(this.dragStartNode.id, targetNode.id);
        } else if (!targetNode) {
            // Create new node and connect
            const newNode = this.graphApp.createNode(pos.x, pos.y);
            this.graphApp.createEdge(this.dragStartNode.id, newNode.id);
            this.graphApp.updateNodeSizes();
        }
    }

    handleTap(target, timeStamp, type) {
        const doubleTapDelay = 350;
        const timeSinceLastTap = timeStamp - (this.previousTapTime || 0);
        
        if (timeSinceLastTap < doubleTapDelay && this.previousTapTarget === target) {
            // Double tap detected
            this.handleDoubleTap(target, type);
            this.previousTapTime = 0;
            this.previousTapTarget = null;
        } else {
            // Single tap - set timeout to execute after double-tap window
            this.previousTapTime = timeStamp;
            this.previousTapTarget = target;
            
            setTimeout(() => {
                if (this.previousTapTarget === target && this.previousTapTime === timeStamp) {
                    this.handleSingleTap(target, type);
                }
            }, doubleTapDelay);
        }
    }
    
    handleSingleTap(target, type) {
        if (type === 'node') {
            this.graphApp.setPrimaryNode(target.id);
        }
    }
    
    handleDoubleTap(target, type) {
        if (type === 'node') {
            this.graphApp.openNodeModal(target);
        } else if (type === 'edge') {
            this.graphApp.openEdgeModal(target);
        }
    }

    getMousePos(e) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    }
    
    getTouchPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const touch = e.touches[0] || e.changedTouches[0];
        return {
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
        };
    }

    getTempConnection() {
        return this.tempConnection;
    }
}

