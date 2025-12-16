export class Physics {
    constructor(config) {
        this.repulsionStrength = config.repulsionStrength || 1000;
        this.overlapRepulsionMultiplier = config.overlapRepulsionMultiplier || 100; // New multiplier for strong overlap repulsion
        this.nodeEdgeRepulsionStrength = config.nodeEdgeRepulsionStrength || 0.5; // New strength for gentle node-edge repulsion
        this.attractionStrength = config.attractionStrength || 0.1;
        this.damping = config.damping || 0.92; // Slightly increased damping
        this.settlingThreshold = config.settlingThreshold || 0.5; // Velocity threshold for settling
        this.minDistance = config.minDistance || 50;
        this.maxForce = config.maxForce || 10;
        this.minNodeDistance = config.minNodeDistance || 10; // Minimum distance between node surfaces
        this.draggedNode = null;
        this.dragOffset = { x: 0, y: 0 };
    }

    calculateRepulsionForces(nodes) {
        // Calculate repulsion forces between all pairs of nodes
        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const nodeA = nodes[i];
                const nodeB = nodes[j];
                
                // Calculate distance between node centers
                const dx = nodeB.x - nodeA.x;
                const dy = nodeB.y - nodeA.y;
                const distanceBetweenCenters = Math.sqrt(dx * dx + dy * dy);
                
                // Calculate the distance between node surfaces
                const surfaceDistance = distanceBetweenCenters - nodeA.radius - nodeB.radius;
                
                // Calculate the effective distance for repulsion calculation
                // This is the distance from touching minus the minimum desired distance
                const effectiveDistance = surfaceDistance - this.minNodeDistance;
                
                // Only apply repulsion if nodes are closer than desired
                if (effectiveDistance < 100) { // Apply repulsion when nodes are getting close
                    // Avoid division by zero
                    const actualDistance = Math.max(distanceBetweenCenters, 1);
                    
                    // Calculate repulsion force inversely proportional to effective distance
                    // When effectiveDistance is negative (nodes overlapping), apply extremely strong force
                    // When effectiveDistance is positive but small, force decreases
                    let repulsionForce;
                    if (surfaceDistance <= 0) {
                        // Nodes are overlapping - apply extremely strong repulsion
                        const overlapAmount = Math.abs(surfaceDistance);
                        repulsionForce = this.repulsionStrength * this.overlapRepulsionMultiplier * (1 + overlapAmount);
                    } else if (effectiveDistance <= 0) {
                        // Nodes are too close but not overlapping - very strong repulsion
                        repulsionForce = this.repulsionStrength * 10 / Math.max(Math.abs(effectiveDistance), 1);
                    } else {
                        // Nodes are close but not touching - moderate repulsion
                        repulsionForce = this.repulsionStrength / (effectiveDistance + 1);
                    }
                    
                    // Calculate unit vector from nodeA to nodeB
                    const unitX = dx / actualDistance;
                    const unitY = dy / actualDistance;
                    
                    // Apply force (repulsion pushes nodes apart)
                    const forceX = repulsionForce * unitX;
                    const forceY = repulsionForce * unitY;
                    
                    // Apply force to both nodes (Newton's third law)
                    if (!nodeA.fixed) {
                        nodeA.vx -= forceX;
                        nodeA.vy -= forceY;
                    }
                    
                    if (!nodeB.fixed) {
                        nodeB.vx += forceX;
                        nodeB.vy += forceY;
                    }
                }
            }
        }
    }

    calculateAttractionForces(edges, nodes) {
        // Calculate attraction forces along edges
        for (let edge of edges) {
            const sourceNode = nodes.find(n => n.id === edge.sourceId);
            const targetNode = nodes.find(n => n.id === edge.targetId);
            
            if (!sourceNode || !targetNode) continue;
            
            // Calculate distance between connected nodes
            const dx = targetNode.x - sourceNode.x;
            const dy = targetNode.y - sourceNode.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // Avoid division by zero
            const actualDistance = Math.max(distance, 1);
            
            // Calculate attraction force (linear with distance)
            // Force = attractionStrength * distance
            const attractionForce = this.attractionStrength * actualDistance;
            
            // Calculate unit vector from source to target
            const unitX = dx / actualDistance;
            const unitY = dy / actualDistance;
            
            // Apply force (attraction pulls nodes together)
            const forceX = attractionForce * unitX;
            const forceY = attractionForce * unitY;
            
            // Apply force to both nodes
            if (!sourceNode.fixed) {
                sourceNode.vx += forceX;
                sourceNode.vy += forceY;
            }
            
            if (!targetNode.fixed) {
                targetNode.vx -= forceX;
                targetNode.vy -= forceY;
            }
        }
    }

    calculateNodeEdgeRepulsion(nodes, edges) {
        let isOverlapping = false;
        // Calculate gentle repulsion forces between nodes and edges they overlap
        for (let node of nodes) {
            if (node.fixed) continue; // Skip fixed nodes
            
            for (let edge of edges) {
                const sourceNode = nodes.find(n => n.id === edge.sourceId);
                const targetNode = nodes.find(n => n.id === edge.targetId);
                
                if (!sourceNode || !targetNode) continue;
                if (node === sourceNode || node === targetNode) continue; // Skip if node is part of the edge
                
                // Calculate distance from node center to edge line segment
                const distanceToEdge = this.distanceFromPointToLineSegment(
                    node.x, node.y,
                    sourceNode.x, sourceNode.y,
                    targetNode.x, targetNode.y
                );
                
                // Check if node overlaps with edge (distance < node radius)
                if (distanceToEdge < node.radius) {
                    isOverlapping = true;
                    // Calculate the closest point on the edge to the node
                    const closestPoint = this.closestPointOnLineSegment(
                        node.x, node.y,
                        sourceNode.x, sourceNode.y,
                        targetNode.x, targetNode.y
                    );
                    
                    // Calculate direction vector from closest point to node center
                    const dx = node.x - closestPoint.x;
                    const dy = node.y - closestPoint.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    
                    if (distance > 0) {
                        // Calculate unit vector for repulsion direction
                        const unitX = dx / distance;
                        const unitY = dy / distance;
                        
                        // Calculate gentle repulsion force based on overlap amount
                        const overlapAmount = node.radius - distanceToEdge;
                        const repulsionForce = this.nodeEdgeRepulsionStrength * overlapAmount;
                        
                        // Apply gentle repulsion force to push node away from edge
                        node.vx += repulsionForce * unitX;
                        node.vy += repulsionForce * unitY;
                    }
                }
            }
        }
        return isOverlapping;
    }

    distanceFromPointToLineSegment(px, py, x1, y1, x2, y2) {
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

    closestPointOnLineSegment(px, py, x1, y1, x2, y2) {
        const A = px - x1;
        const B = py - y1;
        const C = x2 - x1;
        const D = y2 - y1;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        
        if (lenSq === 0) return { x: x1, y: y1 };
        
        let param = dot / lenSq;
        param = Math.max(0, Math.min(1, param)); // Clamp to [0, 1]
        
        return {
            x: x1 + param * C,
            y: y1 + param * D
        };
    }

    updatePositions(nodes, canvasWidth, canvasHeight) {
        for (let node of nodes) {
            if (node.fixed) {
                // Fixed nodes don't move
                if (node.fx !== undefined && node.fy !== undefined) {
                    node.x = node.fx;
                    node.y = node.fy;
                }
                node.vx = 0;
                node.vy = 0;
                continue;
            }
            
            // Limit force magnitude to prevent instability
            const forceMagnitude = Math.sqrt(node.vx * node.vx + node.vy * node.vy);
            if (forceMagnitude > this.maxForce) {
                node.vx = (node.vx / forceMagnitude) * this.maxForce;
                node.vy = (node.vy / forceMagnitude) * this.maxForce;
            }
            
            // Update position based on velocity, but prioritize animation if active
            if (!node.isAnimatingPosition) {
                node.x += node.vx;
                node.y += node.vy;
            } else {
                // If animating position, apply physics forces as a slight perturbation
                // This allows for some relative movement while the main animation is happening
                node.x += node.vx * 0.1; // Apply a fraction of physics velocity
                node.y += node.vy * 0.1;
            }
            
            // Apply damping to velocity
            node.vx *= this.damping;
            node.vy *= this.damping;

            // If velocity is very low, stop movement to prevent vibration
            if (Math.abs(node.vx) < this.settlingThreshold && Math.abs(node.vy) < this.settlingThreshold) {
                node.vx = 0;
                node.vy = 0;
                node.settled = true;
            } else {
                node.settled = false;
            }
            
            // Keep nodes within canvas bounds
            const margin = node.radius + 10;
            node.x = Math.max(margin, Math.min(canvasWidth - margin, node.x));
            node.y = Math.max(margin, Math.min(canvasHeight - margin, node.y));
        }
    }

    applyForces(nodes, edges, canvasWidth, canvasHeight) {
        // Only apply forces to nodes that are not settled
        const unsettledNodes = nodes.filter(node => !node.settled);
        if (unsettledNodes.length > 0) {
            this.calculateRepulsionForces(unsettledNodes);
            this.calculateAttractionForces(edges.filter(edge => 
                unsettledNodes.some(node => node.id === edge.sourceId) || 
                unsettledNodes.some(node => node.id === edge.targetId)
            ), unsettledNodes);
            const isEdgeOverlapping = this.calculateNodeEdgeRepulsion(unsettledNodes, edges);
            
            // Check for node-node overlap in calculateRepulsionForces
            let isNodeOverlapping = false;
            for (let i = 0; i < unsettledNodes.length; i++) {
                for (let j = i + 1; j < unsettledNodes.length; j++) {
                    const nodeA = unsettledNodes[i];
                    const nodeB = unsettledNodes[j];
                    const distanceBetweenCenters = Math.sqrt((nodeB.x - nodeA.x)**2 + (nodeB.y - nodeA.y)**2);
                    const surfaceDistance = distanceBetweenCenters - nodeA.radius - nodeB.radius;
                    if (surfaceDistance <= 0) {
                        isNodeOverlapping = true;
                        break;
                    }
                }
                if (isNodeOverlapping) break;
            }

            // If any node is overlapping another node or an edge, force all nodes to be unsettled
            if (isNodeOverlapping || isEdgeOverlapping) {
                nodes.forEach(node => node.settled = false);
            }

            this.updatePositions(unsettledNodes, canvasWidth, canvasHeight);
        }
    }

    startDrag(node, mouseX, mouseY) {
        this.draggedNode = node;
        this.dragOffset = { x: mouseX - node.x, y: mouseY - node.y };
        this.draggedNode.fixed = true; // Fix the node while dragging
    }

    drag(mouseX, mouseY) {
        if (this.draggedNode) {
            this.draggedNode.x = mouseX - this.dragOffset.x;
            this.draggedNode.y = mouseY - this.dragOffset.y;
            this.draggedNode.fx = this.draggedNode.x; // Update fixed position
            this.draggedNode.fy = this.draggedNode.y;
        }
    }

    endDrag() {
        if (this.draggedNode) {
            this.draggedNode.fixed = false; // Unfix the node after dragging
            this.draggedNode.fx = undefined; // Clear fixed position
            this.draggedNode.fy = undefined;
            this.draggedNode = null;
        }
    }
}
