// Basic pathfinding visualizer (grid + BFS, DFS, Dijkstra, A*)
const ROWS = 20;
const COLS = 40;

// DOM
const gridEl = document.getElementById('grid');
const visualizeBtn = document.getElementById('visualize-btn');
const algorithmSelect = document.getElementById('algorithm-select');
const clearPathBtn = document.getElementById('clear-path-btn');
const clearWallsBtn = document.getElementById('clear-walls-btn');
const generateMazeBtn = document.getElementById('generate-maze-btn');
const speedSelect = document.getElementById('speed-select');

let speed = Number(speedSelect.value);

// Grid Model
let grid = [];
let isMouseDown = false;
let placingStart = false;
let placingEnd = false;
let startNode = {r: Math.floor(ROWS/2), c: 6};
let endNode = {r: Math.floor(ROWS/2), c: COLS - 7};

// Helper: create grid in DOM and model
function buildGrid(){
  gridEl.innerHTML = '';
  grid = [];
  gridEl.style.gridTemplateColumns = `repeat(${COLS}, ${getComputedStyle(document.documentElement).getPropertyValue('--cell-size')})`;
  // But fallback: explicit px
  gridEl.style.gridTemplateColumns = `repeat(${COLS}, ${22}px)`;
  for(let r=0;r<ROWS;r++){
    const row = [];
    for(let c=0;c<COLS;c++){
      const cellEl = document.createElement('div');
      cellEl.className = 'cell';
      cellEl.dataset.r = r;
      cellEl.dataset.c = c;
      gridEl.appendChild(cellEl);

      const node = {
        r, c,
        isWall: false,
        prev: null,
        dist: Infinity,
        el: cellEl
      };
      row.push(node);

      // events
      cellEl.addEventListener('mousedown', (e) => {
        isMouseDown = true;
        if(e.shiftKey){
          setStart(node);
        } else if(e.ctrlKey || e.metaKey){
          setEnd(node);
        } else {
          toggleWall(node);
        }
      });
      cellEl.addEventListener('mouseenter', (e) => {
        if(isMouseDown && !(e.shiftKey || e.ctrlKey || e.metaKey)){
          toggleWall(node, true);
        }
      });
      cellEl.addEventListener('mouseup', () => { isMouseDown = false; });
    }
    grid.push(row);
  }
  // set start & end visuals
  updateStartEnd();
}

// toggle wall
function toggleWall(node, forceOn=false){
  node.isWall = forceOn ? true : !node.isWall;
  node.el.classList.toggle('wall', node.isWall);
}

// set start
function setStart(node){
  startNode = {r: node.r, c: node.c};
  updateStartEnd();
}
// set end
function setEnd(node){
  endNode = {r: node.r, c: node.c};
  updateStartEnd();
}
function updateStartEnd(){
  clearAllVisuals();
  grid.forEach(row => row.forEach(n => {
    n.el.classList.remove('start','end');
  }));
  grid[startNode.r][startNode.c].el.classList.add('start');
  grid[endNode.r][endNode.c].el.classList.add('end');
}

// clear path (visited & path)
function clearPathVisuals(){
  grid.forEach(row => row.forEach(n => {
    n.el.classList.remove('visited','path');
    n.prev = null;
    n.dist = Infinity;
  }));
}

// clear walls
function clearWalls(){
  grid.forEach(row => row.forEach(n => {
    n.isWall = false;
    n.el.classList.remove('wall');
  }));
}

// clear everything (except start/end)
function clearAllVisuals(){
  grid.forEach(row => row.forEach(n => {
    n.el.classList.remove('visited','path');
    n.prev = null;
    n.dist = Infinity;
  }));
}

// Graph helpers 
function neighbors(node){
  const deltas = [[-1,0],[1,0],[0,-1],[0,1]];
  const list = [];
  for(const [dr,dc] of deltas){
    const nr = node.r + dr, nc = node.c + dc;
    if(nr>=0 && nr<ROWS && nc>=0 && nc<COLS){
      const nb = grid[nr][nc];
      if(!nb.isWall) list.push(nb);
    }
  }
  return list;
}

// reconstruct path
function reconstructPath(endNodeModel){
  const path = [];
  let cur = endNodeModel;
  while(cur && cur.prev){
    path.push(cur);
    cur = cur.prev;
  }
  return path.reverse();
}

// sleep helper for animation
function sleep(ms){ return new Promise(res=>setTimeout(res, ms)); }

// Algorithms (return visited order and set prev pointers)

// BFS
async function runBFS(){
  clearAllVisuals();
  const start = grid[startNode.r][startNode.c];
  const end = grid[endNode.r][endNode.c];
  const q = [start];
  const visited = new Set();
  visited.add(start);
  const order = [];
  while(q.length){
    const node = q.shift();
    order.push(node);
    if(node === end) break;
    for(const nb of neighbors(node)){
      if(!visited.has(nb)){
        visited.add(nb);
        nb.prev = node;
        q.push(nb);
      }
    }
  }
  return {order, path: reconstructPath(end)};
}

// DFS (iterative)
async function runDFS(){
  clearAllVisuals();
  const start = grid[startNode.r][startNode.c];
  const end = grid[endNode.r][endNode.c];
  const stack = [start];
  const visited = new Set();
  visited.add(start);
  const order = [];
  while(stack.length){
    const node = stack.pop();
    order.push(node);
    if(node === end) break;
    for(const nb of neighbors(node)){
      if(!visited.has(nb)){
        visited.add(nb);
        nb.prev = node;
        stack.push(nb);
      }
    }
  }
  return {order, path: reconstructPath(end)};
}

// Dijkstra (uniform cost; all edge weights=1)
async function runDijkstra(){
  clearAllVisuals();
  const start = grid[startNode.r][startNode.c];
  const end = grid[endNode.r][endNode.c];

  // min-heap simple via array (inefficient but fine for demo)
  start.dist = 0;
  const pq = [start];
  const order = [];
  const visitedSet = new Set();

  while(pq.length){
    // pop minimal dist
    pq.sort((a,b)=>a.dist-b.dist);
    const node = pq.shift();
    if(visitedSet.has(node)) continue;
    visitedSet.add(node);
    order.push(node);
    if(node === end) break;
    for(const nb of neighbors(node)){
      const alt = node.dist + 1;
      if(alt < nb.dist){
        nb.dist = alt;
        nb.prev = node;
        pq.push(nb);
      }
    }
  }
  return {order, path: reconstructPath(end)};
}

// A* (Manhattan heuristic)
function heuristic(a,b){
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
}

// A* (robust, drop-in replacement)
async function runAstar() {
  clearAllVisuals(); // ensures prev/dist cleared

  const start = grid[startNode.r][startNode.c];
  const end = grid[endNode.r][endNode.c];

  // If start or end is a wall, bail out early
  if (start.isWall || end.isWall) {
    console.warn('Start or end is currently a wall. Clear walls or move start/end.');
    return { order: [], path: [] };
  }

  // gScore and fScore maps
  const gScore = new Map();
  const fScore = new Map();

  function g(n) { return gScore.has(n) ? gScore.get(n) : Infinity; }
  function f(n) { return fScore.has(n) ? fScore.get(n) : Infinity; }

  gScore.set(start, 0);
  fScore.set(start, heuristic(start, end));

  // open list as an array + a Set for quick membership checks
  const open = [start];
  const openSet = new Set([start]);
  const closed = new Set();
  const order = [];

  while (open.length > 0) {
    // pick node in open with lowest fScore
    open.sort((a, b) => f(a) - f(b));
    const node = open.shift();
    openSet.delete(node);

    // If this node was already visited/closed, skip
    if (closed.has(node)) continue;

    order.push(node);

    if (node === end) {
      // Found target
      return { order, path: reconstructPath(end) };
    }

    closed.add(node);

    for (const nb of neighbors(node)) {
      if (closed.has(nb)) continue;

      const tentativeG = g(node) + 1; // cost between neighbors is 1

      if (tentativeG < g(nb)) {
        // Better path found
        nb.prev = node;
        gScore.set(nb, tentativeG);
        fScore.set(nb, tentativeG + heuristic(nb, end));

        if (!openSet.has(nb)) {
          open.push(nb);
          openSet.add(nb);
        }
      }
    }
  }

  // No path found
  console.warn('A* finished: no path found');
  return { order, path: [] };
}

// Animation driver
async function animateRun(result){
  const {order, path} = result;
  for(let i=0;i<order.length;i++){
    const n = order[i];
    if((n.r === startNode.r && n.c === startNode.c) || (n.r===endNode.r && n.c===endNode.c)) continue;
    n.el.classList.add('visited');
    await sleep(speed);
  }
  // show path
  for(let i=0;i<path.length;i++){
    const n = path[i];
    if((n.r === startNode.r && n.c === startNode.c) || (n.r===endNode.r && n.c===endNode.c)) continue;
    n.el.classList.add('path');
    await sleep(Math.max(2, speed/1.5));
  }
}

// Maze generation (simple random)
function randomMaze(){
  clearWalls();
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      if(Math.random() < 0.28 && !(r===startNode.r && c===startNode.c) && !(r===endNode.r && c===endNode.c)){
        grid[r][c].isWall = true;
        grid[r][c].el.classList.add('wall');
      }
    }
  }
}

// Events
visualizeBtn.addEventListener('click', async ()=>{
  speed = Number(speedSelect.value);
  const alg = algorithmSelect.value;
  let result;
  if(alg === 'bfs') result = await runBFS();
  else if(alg === 'dfs') result = await runDFS();
  else if(alg === 'dijkstra') result = await runDijkstra();
  else result = await runAstar();
  await animateRun(result);
});

clearPathBtn.addEventListener('click', () => {
  clearAllVisuals();
  updateStartEnd();
});

clearWallsBtn.addEventListener('click', () => {
  clearWalls();
  clearAllVisuals();
  updateStartEnd();
});

generateMazeBtn.addEventListener('click', () => {
  randomMaze();
});

// mouse up handler global
document.addEventListener('mouseup', ()=> isMouseDown = false);

// init grid
buildGrid();
