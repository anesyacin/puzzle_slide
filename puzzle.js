/* ====================== GLOBAL VARIABLES ====================== */
const container = document.querySelector('.puzzle-container');
const timerEl = document.querySelector('.timer');
const moveSound = document.getElementById('moveSound');

let tiles = [];
let emptyIndex = 8;
let timer = 0;
let timerInterval;
let lastShuffledTiles = []; // save last shuffled state

/* ====================== HELPER FUNCTIONS ====================== */
function serialize(arr){ return arr.map(x=>x===null?"_":x).join(""); }
function deserialize(str){ return str.split("").map(x=>x==="_"?null:Number(x)); }
function getNeighbors(state){
  const neighbors=[];
  const arr=state.split("");
  const emptyIndex=arr.indexOf("_");
  const moves=[emptyIndex-3,emptyIndex+3,emptyIndex%3!==0?emptyIndex-1:-1,emptyIndex%3!==2?emptyIndex+1:-1].filter(i=>i>=0&&i<9);
  for(const move of moves){
    const copy=[...arr];
    [copy[emptyIndex],copy[move]]=[copy[move],copy[emptyIndex]];
    neighbors.push(copy.join(""));
  }
  return neighbors;
}
function reconstructPath(parent, goal){
  const path=[];
  let current=goal;
  while(parent.has(current)){
    path.push(current);
    current=parent.get(current);
  }
  path.push(current);
  return path.reverse();
}
function buildHierarchy(tree, root){

  const visited = new Set();

  function build(node){

    if(visited.has(node)){
      return { name: node, children: [] };
    }

    visited.add(node);

    return {
      name: node,
      children: (tree[node] || []).map(child => build(child))
    };
  }

  return build(root);
}

/* ====================== PUZZLE FUNCTIONS ====================== */
function init(){
  container.innerHTML="";
  tiles=Array.from({length:9},(_,i)=>i+1);
  tiles[8]=null;
  emptyIndex=8;
  tiles.forEach((num,idx)=>{
    const div=document.createElement('div');
    div.classList.add('tile');
    if(num===null) div.classList.add('empty'); else div.textContent=num;
    container.appendChild(div);
    div.addEventListener('click',()=>moveTile(idx));
  });
  highlightCorrect();
  startTimer();
}
function startTimer(){ clearInterval(timerInterval); timer=0; timerEl.textContent=`Time: 0s`; timerInterval=setInterval(()=>{timer++; timerEl.textContent=`Time: ${timer}s`;},1000);}
function moveTile(idx){
  const validMoves=[idx-3,idx+3,idx%3!==0?idx-1:-1,idx%3!==2?idx+1:-1];
  if(validMoves.includes(emptyIndex)){ [tiles[idx],tiles[emptyIndex]]=[tiles[emptyIndex],tiles[idx]]; emptyIndex=idx; renderTiles(); moveSound.play();}
}
function renderTiles(){
  container.childNodes.forEach((div,idx)=>{ const num=tiles[idx]; div.textContent=num||""; div.className='tile'; if(num===null) div.classList.add('empty'); });
  highlightCorrect();
  checkWin();
}
function highlightCorrect(){ container.childNodes.forEach((div,idx)=>{ if(tiles[idx]===idx+1) div.classList.add('correct'); }); }
function getValidMoves(){ return [emptyIndex-3,emptyIndex+3,emptyIndex%3!==0?emptyIndex-1:-1,emptyIndex%3!==2?emptyIndex+1:-1].filter(i=>i>=0&&i<9); }
function shuffle(){
  for(let i=0;i<100;i++){
    const validMoves=getValidMoves();
    const randomMove=validMoves[Math.floor(Math.random()*validMoves.length)];
    [tiles[emptyIndex],tiles[randomMove]]=[tiles[randomMove],tiles[emptyIndex]];
    emptyIndex=randomMove;
  }
  lastShuffledTiles=[...tiles];
  renderTiles();
  startTimer();
}
document.getElementById('restoreBtn').addEventListener('click',()=>{
  if(lastShuffledTiles.length===0) return;
  tiles=[...lastShuffledTiles];
  emptyIndex=tiles.indexOf(null);
  renderTiles();
  startTimer();
});
function checkWin(){ if(tiles.slice(0,8).every((num,idx)=>num===idx+1)){ clearInterval(timerInterval); setTimeout(()=>alert(`You won in ${timer} seconds!`),100);} }

/* ====================== SOLVERS ====================== */
function bfsSolve(startTiles){
  const goal="12345678_";
  const start=serialize(startTiles);
  const queue=[start];
  const visited=new Set([start]);
  const parent=new Map();
  const tree={}; tree[start]=[];
  while(queue.length>0){
    const current=queue.shift();
    if(current===goal) return {path:reconstructPath(parent,current),parent,tree};
    const neighbors=getNeighbors(current);
    for(const next of neighbors){
      if(!visited.has(next)){
        visited.add(next);
        parent.set(next,current);
        if(!tree[current]) tree[current]=[];
        tree[current].push(next);
        queue.push(next);
      }
    }
  }
  return null;
}

function dfsSolve(startTiles){
  const goal="12345678_";
  const start=serialize(startTiles);
  const stack=[start];
  const visited=new Set([start]);
  const parent=new Map();
  while(stack.length>0){
    const current=stack.pop();
    if(current===goal) return {path:reconstructPath(parent,current),parent,visited};
    const neighbors=getNeighbors(current);
    for(const next of neighbors){
      if(!visited.has(next)){
        visited.add(next);
        parent.set(next,current);
        stack.push(next);
      }
    }
  }
  return null;
}

function ldsSolve(startTiles,depthLimit=20){
  const goal="12345678_";
  const start=serialize(startTiles);
  const stack=[{state:start,depth:0}];
  const visited=new Set([start]);
  const parent=new Map();
  while(stack.length>0){
    const {state:current,depth}=stack.pop();
    if(current===goal) return {path:reconstructPath(parent,current),parent,visited};
    if(depth>=depthLimit) continue;
    const neighbors=getNeighbors(current);
    for(const next of neighbors){
      if(!visited.has(next)){
        visited.add(next);
        parent.set(next,current);
        stack.push({state:next,depth:depth+1});
      }
    }
  }
  return null;
}

function idfsSolve(startTiles, maxDepth = 30){

  const goal = "12345678_";
  const start = serialize(startTiles);

  const tree = {};
  tree[start] = [];

  for(let depthLimit = 0; depthLimit <= maxDepth; depthLimit++){

    const stack = [{state:start, depth:0}];
    const visited = new Set([start]);
    const parent = new Map();

    while(stack.length > 0){

      const {state:current, depth} = stack.pop();

      if(current === goal){
        return {
          path: reconstructPath(parent,current),
          visited: visited,
          tree: tree,
          depthReached: depthLimit
        };
      }

      if(depth >= depthLimit) continue;

      const neighbors = getNeighbors(current);

      for(const next of neighbors){

        if(!visited.has(next)){

          visited.add(next);
          parent.set(next,current);

          if(!tree[current]) tree[current] = [];
          tree[current].push(next);

          stack.push({state:next, depth:depth+1});
        }

      }

    }

  }

  return null;
}
/* ====================== VISUALIZATION ====================== */
function animateSolution(path){
  let step=0;
  const interval=setInterval(()=>{
    if(step>=path.length){clearInterval(interval); return;}
    tiles=deserialize(path[step]);
    emptyIndex=tiles.indexOf(null);
    renderTiles();
    step++;
  },400);
}

function drawTree(tree,solutionPath,color="red"){
  document.getElementById("tree").innerHTML="";
  const width=900,height=500;
  const svg=d3.select("#tree").append("svg").attr("width",width).attr("height",height);
  const rootState=Object.keys(tree)[0];
  const data=buildHierarchy(tree,rootState);
  const root=d3.hierarchy(data);
  const treeLayout=d3.tree().size([width-100,height-100]);
  treeLayout(root);
  const g=svg.append("g").attr("transform","translate(50,50)");
  g.selectAll(".link").data(root.links()).enter().append("line")
    .attr("x1",d=>d.source.x).attr("y1",d=>d.source.y)
    .attr("x2",d=>d.target.x).attr("y2",d=>d.target.y)
    .attr("stroke",d=>{
  const s = solutionPath.indexOf(d.source.data.name);
  const t = solutionPath.indexOf(d.target.data.name);
  return (s !== -1 && t === s+1) ? color : "#ccc";
});
  g.selectAll(".node").data(root.descendants()).enter().append("circle")
    .attr("cx",d=>d.x).attr("cy",d=>d.y).attr("r",10)
    .attr("fill",d=>solutionPath.includes(d.data.name)?color:"#69b3a2");
}

/* ====================== DESCRIPTION ====================== */
function showBFSExplanation(result){
  const desc=document.getElementById("bfsDescription");
  const title=document.getElementById("bfsTitle");
  const visitedNodes=Object.keys(result.tree).length;
  const solutionLength=result.path.length-1;
  desc.innerHTML= `
    <b>Breadth-First Search (BFS)</b> explores the puzzle state space level by level.
    <br><br>
    1. Space S: all possible arrangements of the tiles.
    <br>
    2. Neighbors: states reachable by sliding a tile into the empty space.
    <br>
    3. BFS explores level-by-level until the <b>goal (12345678_)</b> is found.
    <br>
    4. BFS does not move to a new level until all current level states are explored.
    <br>
    5. The tree below visualizes states explored, with solution highlighted in red.
    <br><br>
    <b>For this puzzle:</b>
    <br>• States explored: <b>${visitedNodes}</b>
    <br>• Solution depth: <b>${solutionLength} moves</b>
    <br>• Execution time: <b>${result.executionTime} ms</b>
    <br><br>
    In the tree:
    <br>• <span style="color:red"><b>Red nodes</b></span> = solution path
    <br>• Other nodes = explored states
  `;
  title.style.display="block";
  desc.style.display="block";
}

function showDFSExplanation(result){
  const desc=document.getElementById("bfsDescription");
  const title=document.getElementById("bfsTitle");
  if(!result){ desc.innerHTML="<b>DFS could not find a solution</b>"; } 
  else{
    const visitedNodes=result.visited.size;
    const solutionLength=result.path?result.path.length-1:"N/A";
    desc.innerHTML=`
    <b>Depth-First Search (DFS)</b> explores deeply before backtracking.
    <br><br>
    1. Space S: all possible arrangements of the tiles.
    <br>
    2. Neighbors: states reachable by sliding a tile into the empty space.
    <br>
    3. DFS explores as far as possible along each branch before backtracking.
    <br>
    <br><br>
    sadly it isn't workable to visualize dfs as a tree.
    <br><br>
    <b>For this puzzle:</b>
    <br>• States explored: <b>${visitedNodes}</b>
    <br>• Solution depth: <b>${solutionLength} moves</b>
    <br>• Execution time: <b>${result.executionTime} ms</b>
    <br><br>
  `;
  }
  title.style.display="block";
  desc.style.display="block";
}

function showLDSExplanation(result,depthLimit){
  const desc=document.getElementById("bfsDescription");
  const title=document.getElementById("bfsTitle");
  if(!result){ desc.innerHTML=`<b>LDS could not find a solution within depth limit ${depthLimit}</b>`; } 
  else{
    const visitedNodes=result.visited.size;
    const solutionLength=result.path?result.path.length-1:"N/A";
    desc.innerHTML=`
    <b>Limited-Depth Search (LDS)</b> with depth limit <b>${depthLimit}</b>.
    <br><br>
    1. Space S: all possible arrangements of the tiles.
    <br>
    2. Neighbors: states reachable by sliding a tile into the empty space.
    <br>
    3. LDS explores as far as the depth limit allows along each branch before backtracking.
    <br><br>
    sadly it isn't workable to visualize LDS as a tree.
    <br><br>
    <b>For this puzzle:</b>
    <br>• States explored: <b>${visitedNodes}</b>
    <br>• Solution depth: <b>${solutionLength} moves</b>
    <br>• Execution time: <b>${result.executionTime} ms</b>
    <br><br>
  `;
  }
  title.style.display="block";
  desc.style.display="block";
}


function showIDFSExplanation(result){
  const desc = document.getElementById("bfsDescription");
  const title = document.getElementById("bfsTitle");

  if(!result){
    desc.innerHTML = "<b>IDFS could not find a solution</b>";
  }
  else{
    const visitedNodes = result.visited.size;
    const solutionLength = result.path ? result.path.length-1 : "N/A";

    desc.innerHTML =`<b>Iterative Deepening Depth-First Search (IDDFS)</b> combines the advantages of DFS and BFS by repeatedly performing Depth-First Search with an increasing depth limit.
<br><br>

1. Space S: all possible arrangements of the tiles.
<br>

2. Neighbors: states reachable by sliding a tile into the empty space.
<br>

3. At each iteration, IDDFS performs a Depth-First Search but restricts the search to a maximum depth (depth limit).
<br>

4. After exploring all states up to the current depth limit, the algorithm increases the limit and restarts the search.
<br>

5. Because the depth limit grows step by step, the algorithm discovers states level by level like BFS, while each individual search follows DFS along a branch until the depth limit is reached.
<br>

6. This means IDDFS explores the tree depth-first within each iteration, but overall it expands the search frontier level by level.
<br>

7. The tree below visualizes the explored states, with the solution path highlighted in red.
<br><br>

<b>For this puzzle:</b>
<br>• States explored: <b>${visitedNodes}</b>
<br>• Solution depth: <b>${solutionLength} moves</b>
<br>• Execution time: <b>${result.executionTime} ms</b>
<br><br>

In the tree:
<br>• <span style="color:red"><b>Red nodes</b></span> = solution path
<br>• Other nodes = explored states`;
  }

  title.style.display="block";
  desc.style.display="block";
}

/* ====================== BUTTON EVENT LISTENERS ====================== */
document.getElementById('shuffleBtn').addEventListener('click',shuffle);
document.getElementById('resetBtn').addEventListener('click',init);
document.getElementById('solveBtn').addEventListener('click',()=>{

  clearInterval(timerInterval);

  const startTime = performance.now();

  const result = bfsSolve(tiles);

  const endTime = performance.now();
  const executionTime = (endTime - startTime).toFixed(3);

  if(!result){
    alert("Unsolvable puzzle!");
    return;
  }

  result.executionTime = executionTime;

  animateSolution(result.path);
  showBFSExplanation(result);
  drawTree(result.tree,result.path,"red");

});

document.getElementById('dfsSolveBtn').addEventListener('click',()=>{
  clearInterval(timerInterval);
  const startTime = performance.now();
  const result = dfsSolve(tiles);
  const endTime = performance.now();
  const executionTime = (endTime - startTime).toFixed(3);
  if(!result){alert("No solution!"); showDFSExplanation(null); return;}
result.executionTime = executionTime;
  showDFSExplanation(result); // No animation

});

document.getElementById('ldsSolveBtn').addEventListener('click',()=>{
  clearInterval(timerInterval);

  const startTime = performance.now();

  const depthLimit = 20;
  const result = ldsSolve(tiles, depthLimit);

  const endTime = performance.now();
  const executionTime = (endTime - startTime).toFixed(3);

  if(!result){
    alert("No solution within depth limit!");
    showLDSExplanation(null,depthLimit);
    return;
  }

  result.executionTime = executionTime;

  showLDSExplanation(result, depthLimit);
});


document.getElementById('idfsSolveBtn').addEventListener('click',()=>{

  clearInterval(timerInterval);

  const startTime = performance.now();

  const result = idfsSolve(tiles,30);

  const endTime = performance.now();
  const executionTime = (endTime - startTime).toFixed(3);

  if(!result){
    alert("IDFS could not find a solution!");
    showIDFSExplanation(null);
    return;
  }

  result.executionTime = executionTime;

  showIDFSExplanation(result);

  drawTree(result.tree,result.path,"purple");

});
/* ====================== INITIALIZE ====================== */
init();