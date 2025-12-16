export class ModalManager {
    constructor(graphApp) {
        this.graphApp = graphApp;
        this.selectedNode = null;
        this.selectedEdge = null;
        this.confirmCallback = null;
        this.cancelCallback = null;
        
        this.setupModalListeners();
    }

    setupModalListeners() {
        // Node modal
        document.getElementById('node-save').addEventListener('click', () => this.saveNode());
        document.getElementById('node-cancel').addEventListener('click', () => this.closeNodeModal());
        document.getElementById('node-delete').addEventListener('click', () => this.deleteNode());
        
        // Edge modal
        document.getElementById('edge-save').addEventListener('click', () => this.saveEdge());
        document.getElementById('edge-cancel').addEventListener('click', () => this.closeEdgeModal());
        document.getElementById('edge-delete').addEventListener('click', () => this.deleteEdge());
        
        // Confirm modal
        document.getElementById('confirm-ok').addEventListener('click', () => this.confirmAction());
        document.getElementById('confirm-cancel').addEventListener('click', () => this.cancelConfirmAction());
        
        // Close modals when clicking outside (use mousedown, not click)
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('mousedown', (e) => {
                if (e.target === modal) {
                    this.closeAllModals();
                }
            });
        });
    }

    openNodeModal(node) {
        this.selectedNode = node;
        document.getElementById('node-title').value = node.label;
        document.getElementById('node-color').value = node.color;
        document.getElementById('node-modal').style.display = 'block';
    }

    closeNodeModal() {
        document.getElementById('node-modal').style.display = 'none';
        this.selectedNode = null;
    }

    saveNode() {
        if (this.selectedNode) {
            this.selectedNode.label = document.getElementById('node-title').value;
            this.selectedNode.color = document.getElementById('node-color').value;
        }
        this.closeNodeModal();
    }

    deleteNode() {
        if (this.selectedNode) {
            const nodeIdToDelete = this.selectedNode.id;

            // Calculate orphaned nodes *before* any deletion
            const potentialOrphanedNodes = this.graphApp.findAllOrphanedNodesAfterNodeDeletion(nodeIdToDelete);

            if (potentialOrphanedNodes.length > 0) {
                this.showConfirmModal(
                    `Deleting this node will also delete ${potentialOrphanedNodes.length} orphaned node${potentialOrphanedNodes.length > 1 ? 's' : ''}. Continue?`,
                    () => {
                        // User confirmed: perform actual deletion
                        this.graphApp.nodes = this.graphApp.nodes.filter(n => n.id !== nodeIdToDelete);
                        this.graphApp.edges = this.graphApp.edges.filter(e => e.sourceId !== nodeIdToDelete && e.targetId !== nodeIdToDelete);
                        potentialOrphanedNodes.forEach(orphan => {
                            this.graphApp.nodes = this.graphApp.nodes.filter(n => n.id !== orphan.id);
                        });

                        // If primary node was deleted, set a new primary
                        if (nodeIdToDelete === this.graphApp.primaryNodeId && this.graphApp.nodes.length > 0) {
                            this.graphApp.setPrimaryNode(this.graphApp.nodes[0].id);
                        } else if (nodeIdToDelete === this.graphApp.primaryNodeId && this.graphApp.nodes.length === 0) {
                            this.graphApp.primaryNodeId = null; // No nodes left
                        }
                        this.graphApp.updateNodeSizes();
                    },
                    () => {
                        // User cancelled: do nothing, state remains unchanged
                    }
                );
            } else {
                // No orphaned nodes, proceed with deletion directly
                this.graphApp.nodes = this.graphApp.nodes.filter(n => n.id !== nodeIdToDelete);
                this.graphApp.edges = this.graphApp.edges.filter(e => e.sourceId !== nodeIdToDelete && e.targetId !== nodeIdToDelete);
                if (nodeIdToDelete === this.graphApp.primaryNodeId && this.graphApp.nodes.length > 0) {
                    this.graphApp.setPrimaryNode(this.graphApp.nodes[0].id);
                } else if (nodeIdToDelete === this.graphApp.primaryNodeId && this.graphApp.nodes.length === 0) {
                    this.graphApp.primaryNodeId = null;
                }
                this.graphApp.updateNodeSizes();
            }
        }
        this.closeNodeModal();
    }

    openEdgeModal(edge) {
        this.selectedEdge = edge;
        document.getElementById('edge-color').value = edge.color;
        document.getElementById('edge-modal').style.display = 'block';
    }

    closeEdgeModal() {
        document.getElementById('edge-modal').style.display = 'none';
        this.selectedEdge = null;
    }

    saveEdge() {
        if (this.selectedEdge) {
            this.selectedEdge.color = document.getElementById('edge-color').value;
        }
        this.closeEdgeModal();
    }

    deleteEdge() {
        if (this.selectedEdge) {
            const edgeToDelete = this.selectedEdge;

            // Calculate orphaned nodes *before* any deletion
            const potentialOrphanedNodes = this.graphApp.findAllOrphanedNodesAfterEdgeDeletion(edgeToDelete.id);

            if (potentialOrphanedNodes.length > 0) {
                this.showConfirmModal(
                    `Deleting this edge will orphan ${potentialOrphanedNodes.length} node${potentialOrphanedNodes.length > 1 ? 's' : ''}. Delete them too?`,
                    () => {
                        // User confirmed: perform actual deletion
                        this.graphApp.edges = this.graphApp.edges.filter(e => e.id !== edgeToDelete.id);
                        potentialOrphanedNodes.forEach(orphan => {
                            this.graphApp.nodes = this.graphApp.nodes.filter(n => n.id !== orphan.id);
                        });
                        // If primary node was orphaned, set a new primary
                        if (potentialOrphanedNodes.some(n => n.id === this.graphApp.primaryNodeId) && this.graphApp.nodes.length > 0) {
                            this.graphApp.setPrimaryNode(this.graphApp.nodes[0].id);
                        } else if (potentialOrphanedNodes.some(n => n.id === this.graphApp.primaryNodeId) && this.graphApp.nodes.length === 0) {
                            this.graphApp.primaryNodeId = null;
                        }
                        this.graphApp.updateNodeSizes();
                    },
                    () => {
                        // User cancelled: do nothing, state remains unchanged
                    }
                );
            } else {
                // No orphaned nodes, proceed with deletion directly
                this.graphApp.edges = this.graphApp.edges.filter(e => e.id !== edgeToDelete.id);
                this.graphApp.updateNodeSizes();
            }
        }
        this.closeEdgeModal();
    }

    showConfirmModal(message, onConfirm, onCancel) {
        document.getElementById('confirm-message').textContent = message;
        this.confirmCallback = onConfirm;
        this.cancelCallback = onCancel;
        document.getElementById('confirm-modal').style.display = 'block';
    }

    closeConfirmModal() {
        document.getElementById('confirm-modal').style.display = 'none';
        this.confirmCallback = null;
        this.cancelCallback = null;
    }

    confirmAction() {
        if (this.confirmCallback) {
            this.confirmCallback();
        }
        this.closeConfirmModal();
    }

    cancelConfirmAction() {
        if (this.cancelCallback) {
            this.cancelCallback();
        }
        this.closeConfirmModal();
    }

    closeAllModals() {
        this.closeNodeModal();
        this.closeEdgeModal();
        this.closeConfirmModal();
    }
}

