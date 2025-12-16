export class SaveLoadManager {
    constructor(graphApp) {
        this.graphApp = graphApp;
    }

    /**
     * Serialize the current graph state to a JSON object
     */
    serializeGraph() {
        const graphData = {
            version: "1.0",
            timestamp: new Date().toISOString(),
            primaryNodeId: this.graphApp.primaryNodeId,
            nodeCounter: this.graphApp.nodeCounter,
            nodes: this.graphApp.nodes.map(node => ({
                id: node.id,
                label: node.label,
                x: node.x,
                y: node.y,
                radius: node.radius,
                color: node.color,
                isPrimary: node.isPrimary,
                distance: node.distance,
                fixed: node.fixed
            })),
            edges: this.graphApp.edges.map(edge => ({
                id: edge.id,
                sourceId: edge.sourceId,
                targetId: edge.targetId,
                color: edge.color
            }))
        };
        
        return graphData;
    }

    /**
     * Save the current graph to a JSON file
     */
    saveToFile(filename = null) {
        try {
            const graphData = this.serializeGraph();
            const jsonString = JSON.stringify(graphData, null, 2);
            
            // Create filename if not provided
            if (!filename) {
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
                filename = `graph-${timestamp}.json`;
            }
            
            // Create and download file
            const blob = new Blob([jsonString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Clean up
            URL.revokeObjectURL(url);
            
            return true;
        } catch (error) {
            console.error('Error saving graph:', error);
            return false;
        }
    }

    /**
     * Save the current graph to localStorage
     */
    saveToLocalStorage(key = 'graph-autosave') {
        try {
            const graphData = this.serializeGraph();
            const jsonString = JSON.stringify(graphData);
            localStorage.setItem(key, jsonString);
            return true;
        } catch (error) {
            console.error('Error saving to localStorage:', error);
            return false;
        }
    }

    /**
     * Load graph from a JSON file
     */
    loadFromFile() {
        return new Promise((resolve, reject) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json';
            
            input.onchange = async (event) => {
                const file = event.target.files[0];
                if (!file) {
                    reject(new Error('No file selected'));
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = async (e) => {
                    try {
                        const jsonString = e.target.result;
                        const graphData = JSON.parse(jsonString);
                        
                        if (await this.loadGraphData(graphData)) {
                            resolve(graphData);
                        } else {
                            reject(new Error('Failed to load graph data'));
                        }
                    } catch (error) {
                        reject(error);
                    }
                };
                
                reader.onerror = () => reject(new Error('Error reading file'));
                reader.readAsText(file);
            };
            
            input.click();
        });
    }

    /**
     * Load graph from localStorage
     */
    async loadFromLocalStorage(key = 'graph-autosave') {
        try {
            const jsonString = localStorage.getItem(key);
            if (!jsonString) {
                return false;
            }
            
            const graphData = JSON.parse(jsonString);
            return await this.loadGraphData(graphData);
        } catch (error) {
            console.error('Error loading from localStorage:', error);
            return false;
        }
    }

    /**
     * Load graph data from a parsed JSON object
     */
    async loadGraphData(graphData) {
        try {
            // Validate data structure
            if (!graphData || !graphData.nodes || !graphData.edges) {
                throw new Error('Invalid graph data structure');
            }

            // Import the Node and Edge classes
            const { Node } = await import('./Node.js');
            const { Edge } = await import('./Edge.js');

            // Import nodes
            this.graphApp.nodes = [];
            for (const nodeData of graphData.nodes) {
                const node = new Node(
                    nodeData.id,
                    nodeData.label,
                    nodeData.x,
                    nodeData.y,
                    nodeData.radius,
                    nodeData.color,
                    nodeData.isPrimary,
                    nodeData.distance,
                    nodeData.fixed
                );
                
                // Restore fixed position if applicable
                if (nodeData.fixed) {
                    node.fx = nodeData.x;
                    node.fy = nodeData.y;
                }
                
                this.graphApp.nodes.push(node);
            }

            // Import edges
            this.graphApp.edges = [];
            for (const edgeData of graphData.edges) {
                const edge = new Edge(
                    edgeData.id,
                    edgeData.sourceId,
                    edgeData.targetId,
                    edgeData.color
                );
                this.graphApp.edges.push(edge);
            }

            // Restore other properties
            this.graphApp.primaryNodeId = graphData.primaryNodeId || 'root';
            this.graphApp.nodeCounter = graphData.nodeCounter || 1;

            // Update node sizes and center primary node
            this.graphApp.updateNodeSizes();
            
            return true;
        } catch (error) {
            console.error('Error loading graph data:', error);
            return false;
        }
    }

    /**
     * Check if there's an autosave available
     */
    hasAutosave(key = 'graph-autosave') {
        return localStorage.getItem(key) !== null;
    }

    /**
     * Clear autosave data
     */
    clearAutosave(key = 'graph-autosave') {
        localStorage.removeItem(key);
    }

    /**
     * Get autosave info
     */
    getAutosaveInfo(key = 'graph-autosave') {
        try {
            const jsonString = localStorage.getItem(key);
            if (!jsonString) return null;
            
            const graphData = JSON.parse(jsonString);
            return {
                timestamp: graphData.timestamp,
                nodeCount: graphData.nodes?.length || 0,
                edgeCount: graphData.edges?.length || 0
            };
        } catch (error) {
            return null;
        }
    }
}

