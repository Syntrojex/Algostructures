import { parseCode, stepper, nextId, type Lab, type LabStep, type TreeSnap } from './core';
import { holdNewNodes } from './treeHashLabs';

/* ══════════════════════════════════════════════════════════════════════════
   AVL TREE — a binary search tree that rebalances itself with rotations.
   Every node stores its height; after each insert / delete, every node on the path back up checks its
   balance factor (left height − right height). |bf| > 1 → one or two rotations restore the balance.
   ══════════════════════════════════════════════════════════════════════════ */
const AVL_SRC = `
#include <iostream>
#include <algorithm>
#include <queue>
using namespace std;

class Node
{
public:
	int data;
	int height;
	Node* left;
	Node* right;

	Node(int value)
	{
		data = value;
		height = 1;
		left = nullptr;
		right = nullptr;
	}
};

class AVL
{
private:
	Node* root;

	int height(Node* n)
	{
		return n == nullptr ? 0 : n->height;
	}

	int balanceFactor(Node* n)
	{
		return n == nullptr ? 0 : height(n->left) - height(n->right);
	}

	void updateHeight(Node* n)
	{
		n->height = 1 + max(height(n->left), height(n->right));
	}

	Node* rotateRight(Node* y) /*@rr*/
	{
		Node* x = y->left; /*@rr_x*/
		Node* moved = x->right; /*@rr_moved*/
		x->right = y; /*@rr_up*/
		y->left = moved; /*@rr_fix*/
		updateHeight(y); /*@rr_hy*/
		updateHeight(x); /*@rr_hx*/
		return x; /*@rr_ret*/
	}

	Node* rotateLeft(Node* x) /*@rl*/
	{
		Node* y = x->right; /*@rl_y*/
		Node* moved = y->left; /*@rl_moved*/
		y->left = x; /*@rl_up*/
		x->right = moved; /*@rl_fix*/
		updateHeight(x); /*@rl_hx*/
		updateHeight(y); /*@rl_hy*/
		return y; /*@rl_ret*/
	}

	Node* rebalance(Node* n) /*@rb*/
	{
		updateHeight(n); /*@rb_h*/
		int bf = balanceFactor(n); /*@rb_bf*/

		if (bf > 1 && balanceFactor(n->left) >= 0) /*@rb_ll*/
			return rotateRight(n);

		if (bf > 1) /*@rb_lr*/
		{
			n->left = rotateLeft(n->left);
			return rotateRight(n);
		}

		if (bf < -1 && balanceFactor(n->right) <= 0) /*@rb_rr*/
			return rotateLeft(n);

		if (bf < -1) /*@rb_rl*/
		{
			n->right = rotateRight(n->right);
			return rotateLeft(n);
		}

		return n; /*@rb_ok*/
	}

	Node* insertHelper(Node* node, int value) /*@ih*/
	{
		if (node == nullptr) return new Node(value); /*@ih_new*/

		if (value < node->data) node->left = insertHelper(node->left, value); /*@ih_l*/
		else if (value > node->data) node->right = insertHelper(node->right, value); /*@ih_r*/
		else return node; /*@ih_dup*/

		return rebalance(node); /*@ih_rb*/
	}

	Node* removeHelper(Node* node, int value) /*@rm*/
	{
		if (node == nullptr) return nullptr; /*@rm_null*/

		if (value < node->data) node->left = removeHelper(node->left, value); /*@rm_l*/
		else if (value > node->data) node->right = removeHelper(node->right, value); /*@rm_r*/
		else
		{
			if (node->left == nullptr || node->right == nullptr) /*@rm_one*/
			{
				Node* child = node->left ? node->left : node->right;
				delete node;
				return child; /*@rm_ret*/
			}

			Node* succ = node->right; /*@rm_succ*/
			while (succ->left != nullptr) succ = succ->left; /*@rm_walk*/
			node->data = succ->data; /*@rm_copy*/
			node->right = removeHelper(node->right, succ->data); /*@rm_del*/
		}

		return rebalance(node); /*@rm_rb*/
	}

	void inorderHelper(Node* node) /*@in*/
	{
		if (node == nullptr) return; /*@in_null*/
		inorderHelper(node->left); /*@in_left*/
		cout << node->data << " "; /*@in_visit*/
		inorderHelper(node->right); /*@in_right*/
	}

	void preorderHelper(Node* node) /*@pre*/
	{
		if (node == nullptr) return; /*@pre_null*/
		cout << node->data << " "; /*@pre_visit*/
		preorderHelper(node->left); /*@pre_left*/
		preorderHelper(node->right); /*@pre_right*/
	}

	void postorderHelper(Node* node) /*@post*/
	{
		if (node == nullptr) return; /*@post_null*/
		postorderHelper(node->left); /*@post_left*/
		postorderHelper(node->right); /*@post_right*/
		cout << node->data << " "; /*@post_visit*/
	}

public:
	AVL()
	{
		root = nullptr;
	}

	void insert(int value)
	{
		root = insertHelper(root, value); /*@ins*/
	}

	void remove(int value)
	{
		root = removeHelper(root, value); /*@rem*/
	}

	bool search(int value) /*@se*/
	{
		Node* curr = root; /*@se_init*/
		while (curr != nullptr) /*@se_while*/
		{
			if (value == curr->data) return true; /*@se_found*/
			curr = value < curr->data ? curr->left : curr->right; /*@se_step*/
		}
		return false; /*@se_no*/
	}

	void findMin() /*@mn*/
	{
		Node* curr = root; /*@mn_init*/
		while (curr->left != nullptr) curr = curr->left; /*@mn_walk*/
		cout << curr->data << endl; /*@mn_print*/
	}

	void findMax() /*@mx*/
	{
		Node* curr = root; /*@mx_init*/
		while (curr->right != nullptr) curr = curr->right; /*@mx_walk*/
		cout << curr->data << endl; /*@mx_print*/
	}

	void inorder()
	{
		inorderHelper(root); /*@io*/
		cout << endl;
	}

	void preorder()
	{
		preorderHelper(root); /*@po*/
		cout << endl;
	}

	void postorder()
	{
		postorderHelper(root); /*@pt*/
		cout << endl;
	}

	void levelOrder() /*@lo*/
	{
		queue<Node*> q; /*@lo_init*/
		q.push(root); /*@lo_push*/
		while (!q.empty()) /*@lo_while*/
		{
			Node* curr = q.front(); /*@lo_front*/
			q.pop();
			cout << curr->data << " "; /*@lo_print*/
			if (curr->left != nullptr) q.push(curr->left); /*@lo_left*/
			if (curr->right != nullptr) q.push(curr->right); /*@lo_right*/
		}
		cout << endl;
	}

	int getHeight()
	{
		return height(root); /*@gh*/
	}
};
`;
const avl = parseCode(AVL_SRC);

/* ══════════════════════════════════════════════════════════════════════════
   TREE PLAYGROUND source — the SAME class, plus:
     • autoBalance  — a switch: ON = AVL (rotates), OFF = plain BST (stays lopsided, so you can build ANY shape)
     • balanceAll() — fixes a whole lopsided tree, bottom-up, with the usual rotations
     • rotateAt()   — force one rotation at any node you choose
   ══════════════════════════════════════════════════════════════════════════ */
function must(src: string, from: string, to: string): string {
  if (!src.includes(from)) throw new Error('playground source patch missing: ' + from.slice(0, 40));
  return src.replace(from, to);
}
let PLAY_SRC = AVL_SRC;
PLAY_SRC = must(PLAY_SRC, 'class AVL\n', 'class Tree\n');
PLAY_SRC = must(PLAY_SRC, '\tNode* root;\n', '\tNode* root;\n\tbool autoBalance; // true = AVL (rotates), false = plain BST\n');
PLAY_SRC = must(PLAY_SRC, '\tAVL()\n\t{\n\t\troot = nullptr;\n', '\tTree()\n\t{\n\t\troot = nullptr;\n\t\tautoBalance = true;\n');
PLAY_SRC = must(PLAY_SRC, '\t\treturn rebalance(node); /*@ih_rb*/', `\t\tif (!autoBalance) /*@ih_off*/
\t\t{
\t\t\tupdateHeight(node); /*@ih_h*/
\t\t\treturn node; /*@ih_ret*/
\t\t}

\t\treturn rebalance(node); /*@ih_rb*/`);
PLAY_SRC = must(PLAY_SRC, '\t\treturn rebalance(node); /*@rm_rb*/', `\t\tif (!autoBalance) /*@rm_off*/
\t\t{
\t\t\tupdateHeight(node); /*@rm_h*/
\t\t\treturn node; /*@rm_ret2*/
\t\t}

\t\treturn rebalance(node); /*@rm_rb*/`);
PLAY_SRC = must(PLAY_SRC, '\tvoid inorderHelper(Node* node) /*@in*/', `\t// true when EVERY node has a balance factor of -1, 0 or +1
\tbool isBalanced(Node* node) /*@isb*/
\t{
\t\tif (node == nullptr) return true;
\t\treturn abs(balanceFactor(node)) <= 1 && isBalanced(node->left) && isBalanced(node->right);
\t}

\t// Fix a whole lopsided tree: children first, then the node itself
\tNode* balanceAllHelper(Node* node) /*@ba*/
\t{
\t\tif (node == nullptr) return nullptr; /*@ba_null*/

\t\tnode->left = balanceAllHelper(node->left); /*@ba_l*/
\t\tnode->right = balanceAllHelper(node->right); /*@ba_r*/

\t\tnode = rebalance(node); /*@ba_rb*/

\t\tif (abs(balanceFactor(node)) > 1) /*@ba_again*/
\t\t\treturn balanceAllHelper(node);

\t\treturn node;
\t}

\t// Force ONE rotation at the node holding "value" (even if the tree is balanced)
\tNode* rotateAtHelper(Node* node, int value, bool right) /*@ra*/
\t{
\t\tif (node == nullptr) return nullptr; /*@ra_null*/

\t\tif (value < node->data) node->left = rotateAtHelper(node->left, value, right); /*@ra_l*/
\t\telse if (value > node->data) node->right = rotateAtHelper(node->right, value, right); /*@ra_r*/
\t\telse if (right && node->left != nullptr) return rotateRight(node); /*@ra_do_r*/
\t\telse if (!right && node->right != nullptr) return rotateLeft(node); /*@ra_do_l*/

\t\treturn node; /*@ra_none*/
\t}

\tvoid inorderHelper(Node* node) /*@in*/`);
PLAY_SRC = must(PLAY_SRC, '\tvoid insert(int value)\n', `\tvoid setAutoBalance(bool on)
\t{
\t\tautoBalance = on; /*@mode*/
\t}

\tvoid balanceAll()
\t{
\t\twhile (!isBalanced(root)) /*@bat_while*/
\t\t{
\t\t\troot = balanceAllHelper(root); /*@bat*/
\t\t}
\t}

\tvoid rotateAt(int value, bool right)
\t{
\t\troot = rotateAtHelper(root, value, right); /*@rat*/
\t}

\tvoid insert(int value)\n`);
const play = parseCode(PLAY_SRC);

/* ───────────────────────────── state ───────────────────────────── */
interface ANode { v: number; h: number; l: number | null; r: number | null }
interface AState { nodes: Record<number, ANode>; root: number | null; auto?: boolean }  // auto: playground only — true = AVL, false = plain BST
type Attach = (id: number | null) => void;

/* name tags drawn under the nodes while a rebalance runs */
type Role = NonNullable<TreeSnap['roles']>[number];
const R = {
  bad:   { t: 'unbalanced', c: 'pink', d: 'unbalanced — its balance factor is +2 or −2' } as Role,
  heavy: { t: 'heavy child', c: 'orange', d: 'heavy child — the child on the side that is too tall' } as Role,
  grand: { t: 'grandchild', c: 'purple', d: 'grandchild — where the extra height actually is' } as Role,
};

const mk = (st: AState, v: number, l: number | null, r: number | null): number => {
  const id = nextId();
  const hl = l === null ? 0 : st.nodes[l].h, hr = r === null ? 0 : st.nodes[r].h;
  st.nodes[id] = { v, h: 1 + Math.max(hl, hr), l, r };
  return id;
};

/** real structural height/balance (used only for the labels drawn under the nodes) */
function structure(st: AState) {
  const h: Record<number, number> = {};
  const seen = new Set<number>();
  const go = (id: number | null): number => {
    if (id === null || seen.has(id) || !st.nodes[id]) return 0;
    seen.add(id);
    const hh = 1 + Math.max(go(st.nodes[id].l), go(st.nodes[id].r));
    h[id] = hh;
    return hh;
  };
  go(st.root);
  return h;
}

function avlSnap(st: AState): TreeSnap {
  const reach = structure(st);                       // only used to know which nodes are still linked in
  const heights: Record<number, number> = {};
  const bfs: Record<number, number> = {};
  const bad: number[] = [];
  const nodes = Object.keys(st.nodes).map(Number).filter(id => reach[id] !== undefined).map(id => {
    const n = st.nodes[id];
    // the STORED heights — exactly what node->height holds right now (they change only when updateHeight runs)
    const hl = n.l === null ? 0 : st.nodes[n.l]?.h ?? 0, hr = n.r === null ? 0 : st.nodes[n.r]?.h ?? 0;
    heights[id] = n.h;
    bfs[id] = hl - hr;
    if (Math.abs(hl - hr) > 1) bad.push(id);
    return { id, value: n.v, l: n.l, r: n.r };
  });
  return { kind: 'tree', nodes, root: st.root, hi: [], path: [], ptrs: [], heights, bfs, badBadges: bad, pointers: true,
    chip: st.auto === undefined ? undefined : st.auto ? { text: 'autoBalance = true  ·  AVL: inserts and deletes rotate', tone: 'on' } : { text: 'autoBalance = false  ·  plain BST: no rotations, any shape allowed', tone: 'off' } };
}

/* mark, per step, which nodes had their stored height changed compared with the previous step */
function markBumps(steps: LabStep[]): LabStep[] {
  let prev: Record<number, number> = {};
  for (const stp of steps) {
    const sn = stp.snap as TreeSnap;
    const h = sn.heights || {};
    sn.bumped = {};
    for (const id of Object.keys(h).map(Number)) if (prev[id] !== undefined && prev[id] !== h[id]) sn.bumped[id] = h[id] - prev[id];
    prev = h;
  }
  return steps;
}

function init(): AState {
  const st: AState = { nodes: {}, root: null };
  const n10 = mk(st, 10, null, null), n25 = mk(st, 25, null, null), n40 = mk(st, 40, null, null);
  const n20 = mk(st, 20, n10, n25);
  st.root = mk(st, 30, n20, n40);
  return st;
}

/* ───────────────────────────── operations ───────────────────────────── */
function runAvl(st: AState, opId: string, a: Record<string, number>, marks: Record<string, number> = avl.marks): LabStep[] {
  const { S, steps } = stepper(marks, () => avlSnap(st));
  const N = (id: number | null) => (id === null ? 'nullptr' : String(st.nodes[id].v));
  const H = (id: number | null) => (id === null ? 0 : st.nodes[id].h);
  const BF = (id: number | null) => (id === null ? 0 : H(st.nodes[id].l) - H(st.nodes[id].r));
  /* While a rebalance is in progress, `overlay` (roles z/y/x, banner, heavy-path edges…) is merged into every step,
     so the picture keeps telling you WHICH case this is while the rotation runs. */
  let overlay: Partial<TreeSnap> = {};
  const M = (patch: Partial<TreeSnap>): Partial<TreeSnap> => ({ ...overlay, ...patch });
  const attachTo = (parent: number | null, side: 'l' | 'r'): Attach => id => { if (parent === null) st.root = id; else st.nodes[parent][side] = id; };
  const setH = (id: number) => { st.nodes[id].h = 1 + Math.max(H(st.nodes[id].l), H(st.nodes[id].r)); return st.nodes[id].h; };

  /* ── rotations (each pointer pair is changed at once, so the picture never shows a half-finished loop;
        the stage then GLIDES the nodes from their old to their new position) ── */
  /* the banner's live "code line": which pointer assignment is executing RIGHT NOW, with the real node values filled in */
  const C = (code: string): Partial<TreeSnap> => (overlay.banner ? { banner: { ...overlay.banner, code } } : {});
  /* keep the pink "unbalanced" tag visible while the heavy child is being rotated first (LR / RL step 1) */
  const keepBad = (): NonNullable<TreeSnap['roles']> => Object.fromEntries(Object.entries(overlay.roles || {}).filter(([, r]) => r.t === 'unbalanced')) as NonNullable<TreeSnap['roles']>;
  const rotateRight = (y: number, attach: Attach): number => {
    const x0 = st.nodes[y].l as number;
    const vy = N(y), vx = N(x0);
    const mv0 = st.nodes[x0].r;
    overlay = { ...overlay, roles: {
      ...keepBad(),
      [y]: { t: 'y ↓', c: 'orange', d: 'y — the node passed to rotateRight(y): it drops DOWN' },
      [x0]: { t: 'x ↑', c: 'green', d: 'x = y->left — it rises to become the subtree root' },
      ...(mv0 === null ? {} : { [mv0]: { t: 'moved', c: 'cyan', d: 'moved = x->right — this subtree switches parent (x → y)' } }),
    } };
    S('rr', `rotateRight(${vy}): ${vy} is too heavy on the LEFT, so its left child will take its place. Picture ${vy} swinging DOWN to the right while ${vx} swings UP.`, M({ hi: [y], spin: { a: y, b: x0, dir: 'R' }, ...C(`rotateRight(y = ${vy})`) }));
    const x = x0;
    S('rr_x', `x = y->left → x is ${vx}; it becomes the new root of this subtree.`, M({ hi: [y, x], spin: { a: y, b: x, dir: 'R' }, ...C(`Node* x = y->left;      →  x = ${vx}`) }));
    const moved = st.nodes[x].r;
    const vm = N(moved);
    S('rr_moved', `moved = x->right = ${vm}${moved === null ? ' (nothing to move)' : ' — it sits between x and y in sorted order, so it will hang off y'}.`, M({ hi: [x], moved: moved === null ? [] : [moved], spin: { a: y, b: x, dir: 'R' }, ...C(`Node* moved = x->right;  →  moved = ${vm}`) }));
    st.nodes[x].r = y; st.nodes[y].l = moved; attach(x);
    S('rr_up', `x->right = y → ${vy} drops down to become the RIGHT child of ${vx}. Watch ${vx} swing up and ${vy} swing down.`, M({ hi: [x, y], moved: moved === null ? [] : [moved], hotEdges: [], swing: { up: x, down: y, dir: 'R' }, ...C(`x->right = y;   →  ${vx}->right = ${vy}`) }));
    S('rr_fix', `y->left = moved → the in-between subtree${moved === null ? '' : ` (${vm})`} is re-attached under ${vy}.`, M({ hi: [y], moved: moved === null ? [] : [moved], hotEdges: [], ...C(`y->left = moved;  →  ${vy}->left = ${vm}`) }));
    S('rr_hy', `updateHeight(y): ${vy} is lower now → its height is ${setH(y)}.`, M({ hi: [y], hotEdges: [], ...C(`updateHeight(y);  →  ${vy}.height = ${st.nodes[y].h}`) }));
    S('rr_hx', `updateHeight(x): ${vx} is on top now → its height is ${setH(x)}.`, M({ hi: [x], hotEdges: [], ...C(`updateHeight(x);  →  ${vx}.height = ${st.nodes[x].h}`) }));
    S('rr_ret', `return x → ${vx} is the new root of this subtree; the caller stores it in the parent's pointer.`, M({ hi: [x], hotEdges: [], ...C(`return x;  →  ${vx} is the new subtree root`) }));
    return x;
  };
  const rotateLeft = (x: number, attach: Attach): number => {
    const y0 = st.nodes[x].r as number;
    const vx = N(x), vy = N(y0);
    const mv0 = st.nodes[y0].l;
    overlay = { ...overlay, roles: {
      ...keepBad(),
      [x]: { t: 'x ↓', c: 'orange', d: 'x — the node passed to rotateLeft(x): it drops DOWN' },
      [y0]: { t: 'y ↑', c: 'green', d: 'y = x->right — it rises to become the subtree root' },
      ...(mv0 === null ? {} : { [mv0]: { t: 'moved', c: 'cyan', d: 'moved = y->left — this subtree switches parent (y → x)' } }),
    } };
    S('rl', `rotateLeft(${vx}): ${vx} is too heavy on the RIGHT, so its right child will take its place. Picture ${vx} swinging DOWN to the left while ${vy} swings UP.`, M({ hi: [x], spin: { a: x, b: y0, dir: 'L' }, ...C(`rotateLeft(x = ${vx})`) }));
    const y = y0;
    S('rl_y', `y = x->right → y is ${vy}; it becomes the new root of this subtree.`, M({ hi: [x, y], spin: { a: x, b: y, dir: 'L' }, ...C(`Node* y = x->right;      →  y = ${vy}`) }));
    const moved = st.nodes[y].l;
    const vm = N(moved);
    S('rl_moved', `moved = y->left = ${vm}${moved === null ? ' (nothing to move)' : ' — it sits between x and y in sorted order, so it will hang off x'}.`, M({ hi: [y], moved: moved === null ? [] : [moved], spin: { a: x, b: y, dir: 'L' }, ...C(`Node* moved = y->left;   →  moved = ${vm}`) }));
    st.nodes[y].l = x; st.nodes[x].r = moved; attach(y);
    S('rl_up', `y->left = x → ${vx} drops down to become the LEFT child of ${vy}. Watch ${vy} swing up and ${vx} swing down.`, M({ hi: [y, x], moved: moved === null ? [] : [moved], hotEdges: [], swing: { up: y, down: x, dir: 'L' }, ...C(`y->left = x;   →  ${vy}->left = ${vx}`) }));
    S('rl_fix', `x->right = moved → the in-between subtree${moved === null ? '' : ` (${vm})`} is re-attached under ${vx}.`, M({ hi: [x], moved: moved === null ? [] : [moved], hotEdges: [], ...C(`x->right = moved;  →  ${vx}->right = ${vm}`) }));
    S('rl_hx', `updateHeight(x): ${vx} is lower now → its height is ${setH(x)}.`, M({ hi: [x], hotEdges: [], ...C(`updateHeight(x);  →  ${vx}.height = ${st.nodes[x].h}`) }));
    S('rl_hy', `updateHeight(y): ${vy} is on top now → its height is ${setH(y)}.`, M({ hi: [y], hotEdges: [], ...C(`updateHeight(y);  →  ${vy}.height = ${st.nodes[y].h}`) }));
    S('rl_ret', `return y → ${vy} is the new root of this subtree; the caller stores it in the parent's pointer.`, M({ hi: [y], hotEdges: [], ...C(`return y;  →  ${vy} is the new subtree root`) }));
    return y;
  };

  const rebalance = (n: number, attach: Attach): number => {
    overlay = { roles: {} };
    S('rb', `rebalance(${N(n)}): recompute its height, then check its balance factor.`, M({ hi: [n] }));
    S('rb_h', `updateHeight → the height of ${N(n)} is ${setH(n)}.`, M({ hi: [n] }));
    const hl = H(st.nodes[n].l), hr = H(st.nodes[n].r), bf = hl - hr;
    const bad = Math.abs(bf) > 1;
    S('rb_bf', `balanceFactor = height(left) − height(right) = ${hl} − ${hr} = ${bf > 0 ? '+' : ''}${bf}. ${bad ? '|bf| > 1 → UNBALANCED (red). Next: find out WHICH of the 4 cases it is.' : 'Within −1…+1 → this node is balanced.'}`, M({ hi: [n], roles: bad ? { [n]: R.bad } : {} }));
    const sgn = (v: number) => (v > 0 ? '+' : '') + v;
    let res: number;
    if (bf > 1) {
      const y = st.nodes[n].l as number;
      const lbf = BF(y);
      const zy = [[n, y]] as [number, number][];
      if (lbf >= 0) {
        const x = (H(st.nodes[y].l) >= H(st.nodes[y].r) ? st.nodes[y].l : st.nodes[y].r) as number;
        overlay = { roles: { [n]: R.bad, [y]: R.heavy, [x]: R.grand }, hotEdges: [...zy, [y, x]],
          banner: { tag: 'LL', title: 'Left-Left case', rotation: `Fix: ONE single RIGHT rotation at the unbalanced node ${N(n)}`, detail: `Unbalanced node ${N(n)} leans LEFT (${sgn(bf)}) and its left child (heavy child) ${N(y)} also leans left (${sgn(lbf)}). The extra height is on the straight, OUTER left-left line → one RIGHT rotation at the unbalanced node fixes it.` } };
        S('rb_ll', `LL case: unbalanced ${N(n)} (bf ${sgn(bf)}) → heavy child ${N(y)} (bf ${sgn(lbf)}) → grandchild ${N(x)}. The heavy path goes left, left — a straight line → ONE right rotation.`, M({ hi: [n, y] }));
        res = rotateRight(n, attach);
      } else {
        const x = st.nodes[y].r as number;
        overlay = { roles: { [n]: R.bad, [y]: R.heavy, [x]: R.grand }, hotEdges: [...zy, [y, x]],
          banner: { tag: 'LR', title: 'Left-Right case', rotation: `Fix: DOUBLE rotation — LEFT at heavy child ${N(y)}, then RIGHT at the unbalanced node ${N(n)}`, detail: `Unbalanced node ${N(n)} leans LEFT (${sgn(bf)}) but its left child (heavy child) ${N(y)} leans RIGHT (${sgn(lbf)}). The heavy path bends (left, then right) — a zig-zag. One rotation would not cure a zig-zag, so: 1) rotate the heavy child LEFT to straighten it into an LL line, 2) rotate the unbalanced node RIGHT.` } };
        S('rb_lr', `LR case: unbalanced ${N(n)} (bf ${sgn(bf)}) → heavy child ${N(y)} (bf ${sgn(lbf)}) → grandchild ${N(x)}. The heavy path BENDS (left then right) → TWO rotations: heavy child left, then unbalanced node right.`, M({ hi: [n, y, x] }));
        const tagStep = (k: number, what: string) => { overlay = { ...overlay, banner: { ...overlay.banner!, title: `Left-Right case · step ${k} of 2 — ${what}` } }; };
        tagStep(1, 'rotate heavy child LEFT');
        st.nodes[n].l = rotateLeft(y, attachTo(n, 'l'));
        // after step 1 the zig-zag is a straight LL line: z → x → y
        overlay = { roles: { [n]: R.bad, [x]: R.heavy, [y]: R.grand }, hotEdges: [[n, x], [x, y]], banner: overlay.banner };
        tagStep(2, 'rotate unbalanced node RIGHT (now a plain LL)');
        S('rb_lr', `Step 1 done: the zig-zag is now a straight LL line unbalanced ${N(n)} → ${N(x)} → ${N(y)}. Step 2: rotate ${N(n)} right.`, M({ hi: [n, x] }));
        res = rotateRight(n, attach);
      }
    } else if (bf < -1) {
      const y = st.nodes[n].r as number;
      const rbf = BF(y);
      const zy = [[n, y]] as [number, number][];
      if (rbf <= 0) {
        const x = (H(st.nodes[y].r) >= H(st.nodes[y].l) ? st.nodes[y].r : st.nodes[y].l) as number;
        overlay = { roles: { [n]: R.bad, [y]: R.heavy, [x]: R.grand }, hotEdges: [...zy, [y, x]],
          banner: { tag: 'RR', title: 'Right-Right case', rotation: `Fix: ONE single LEFT rotation at the unbalanced node ${N(n)}`, detail: `Unbalanced node ${N(n)} leans RIGHT (${sgn(bf)}) and its right child (heavy child) ${N(y)} also leans right (${sgn(rbf)}). The extra height is on the straight, OUTER right-right line → one LEFT rotation at the unbalanced node fixes it.` } };
        S('rb_rr', `RR case: unbalanced ${N(n)} (bf ${sgn(bf)}) → heavy child ${N(y)} (bf ${sgn(rbf)}) → grandchild ${N(x)}. The heavy path goes right, right — a straight line → ONE left rotation.`, M({ hi: [n, y] }));
        res = rotateLeft(n, attach);
      } else {
        const x = st.nodes[y].l as number;
        overlay = { roles: { [n]: R.bad, [y]: R.heavy, [x]: R.grand }, hotEdges: [...zy, [y, x]],
          banner: { tag: 'RL', title: 'Right-Left case', rotation: `Fix: DOUBLE rotation — RIGHT at heavy child ${N(y)}, then LEFT at the unbalanced node ${N(n)}`, detail: `Unbalanced node ${N(n)} leans RIGHT (${sgn(bf)}) but its right child (heavy child) ${N(y)} leans LEFT (${sgn(rbf)}). The heavy path bends (right, then left) — a zig-zag. So: 1) rotate the heavy child RIGHT to straighten it into an RR line, 2) rotate the unbalanced node LEFT.` } };
        S('rb_rl', `RL case: unbalanced ${N(n)} (bf ${sgn(bf)}) → heavy child ${N(y)} (bf ${sgn(rbf)}) → grandchild ${N(x)}. The heavy path BENDS (right then left) → TWO rotations: heavy child right, then unbalanced node left.`, M({ hi: [n, y, x] }));
        const tagStep = (k: number, what: string) => { overlay = { ...overlay, banner: { ...overlay.banner!, title: `Right-Left case · step ${k} of 2 — ${what}` } }; };
        tagStep(1, 'rotate heavy child RIGHT');
        st.nodes[n].r = rotateRight(y, attachTo(n, 'r'));
        overlay = { roles: { [n]: R.bad, [x]: R.heavy, [y]: R.grand }, hotEdges: [[n, x], [x, y]], banner: overlay.banner };
        tagStep(2, 'rotate unbalanced node LEFT (now a plain RR)');
        S('rb_rl', `Step 1 done: the zig-zag is now a straight RR line unbalanced ${N(n)} → ${N(x)} → ${N(y)}. Step 2: rotate ${N(n)} left.`, M({ hi: [n, x] }));
        res = rotateLeft(n, attach);
      }
    } else {
      overlay = {};
      S('rb_ok', `Balanced → return ${N(n)} unchanged.`, M({ hi: [n] }));
      return n;
    }
    overlay = {};
    return res;
  };

  /* ── insert ── */
  const insert = (v: number) => {
    S('ins', `Called insert(${v}) → root = insertHelper(root, ${v}).`);
    const path: number[] = [];
    const rec = (node: number | null, attach: Attach): number => {
      if (node === null) {
        const id = mk(st, v, null, null);
        S('ih_new', `nullptr → return new Node(${v}) (height 1). It will be linked in by the pointer assignment on the way back up.`, M({ hi: [id], path: path.slice() }));
        return id;
      }
      path.push(node);
      if (v < st.nodes[node].v) {
        S('ih_l', `${v} < ${N(node)} → go LEFT.`, M({ hi: [node], path: path.slice() }));
        st.nodes[node].l = rec(st.nodes[node].l, attachTo(node, 'l'));
      } else if (v > st.nodes[node].v) {
        S('ih_r', `${v} > ${N(node)} → go RIGHT.`, M({ hi: [node], path: path.slice() }));
        st.nodes[node].r = rec(st.nodes[node].r, attachTo(node, 'r'));
      } else {
        S('ih_dup', `${v} == ${N(node)} → already in the tree, ignore it and return the node.`, M({ hi: [node], path: path.slice() }));
        path.pop();
        return node;
      }
      if (st.auto === false) {
        S('ih_off', `Unwinding at ${N(node)}: autoBalance is false → skip the rebalance.`, M({ hi: [node], path: path.slice() }));
        S('ih_h', `updateHeight(node) → height of ${N(node)} is ${setH(node)}. Heights are still kept up to date, only the rotations are switched off.`, M({ hi: [node], path: path.slice() }));
        const bfNow = BF(node);
        S('ih_ret', `return node — no rotation. ${Math.abs(bfNow) > 1 ? `Its balance factor is now ${bfNow > 0 ? '+' : ''}${bfNow} (red): this tree is lopsided. That is fine here — use “Fix tree” to see the rotations.` : `Balance factor ${bfNow > 0 ? '+' : ''}${bfNow}.`}`, M({ hi: [node], path: path.slice() }));
        path.pop();
        return node;
      }
      S('ih_rb', `Unwinding at ${N(node)}: return rebalance(node) — check this node on the way back up.`, M({ hi: [node], path: path.slice() }));
      const res = rebalance(node, attach);
      path.pop();
      return res;
    };
    st.root = rec(st.root, attachTo(null, 'l'));
    S('ins', st.auto === false ? `insert(${v}) finished — plain BST insert, nothing was rotated.` : `insert(${v}) finished. Every node on the path was re-checked, so the tree is balanced again.`);
  };

  /* ── remove ── */
  const remove = (v: number) => {
    S('rem', `Called remove(${v}) → root = removeHelper(root, ${v}).`);
    const rec = (node: number | null, target: number, attach: Attach): number | null => {
      if (node === null) { S('rm_null', `nullptr → ${target} is not in the tree, return nullptr.`); return null; }
      if (target < st.nodes[node].v) {
        S('rm_l', `${target} < ${N(node)} → go LEFT.`, M({ hi: [node] }));
        st.nodes[node].l = rec(st.nodes[node].l, target, attachTo(node, 'l'));
      } else if (target > st.nodes[node].v) {
        S('rm_r', `${target} > ${N(node)} → go RIGHT.`, M({ hi: [node] }));
        st.nodes[node].r = rec(st.nodes[node].r, target, attachTo(node, 'r'));
      } else {
        const { l, r } = st.nodes[node];
        if (l === null || r === null) {
          const child = l ?? r;
          S('rm_one', `Found ${N(node)}: it has ${child === null ? 'no children' : 'one child'}, so just splice it out — the parent will point to ${N(child)}.`, M({ hi: [node] }));
          attach(child);
          delete st.nodes[node];
          S('rm_ret', `delete the node and return its child (${N(child)}).`, M({ hi: child === null ? [] : [child] }));
          return child;
        }
        S('rm_succ', `Found ${N(node)} with TWO children. Its replacement is the SUCCESSOR: the smallest value in the right subtree.`, M({ hi: [node] }));
        let succ = r;
        S('rm_walk', `succ = ${N(succ)} — go left as far as possible…`, M({ hi: [node, succ] }));
        while (st.nodes[succ].l !== null) { succ = st.nodes[succ].l as number; S('rm_walk', `… ${N(succ)}`, M({ hi: [node, succ] })); }
        const sv = st.nodes[succ].v;
        st.nodes[node].v = sv;
        S('rm_copy', `node->data = succ->data → this node now holds ${sv}. (The old ${sv} is still in the right subtree.)`, M({ hi: [node, succ] }));
        S('rm_del', `Delete that duplicate ${sv} from the right subtree: node->right = removeHelper(node->right, ${sv}).`, M({ hi: [node] }));
        st.nodes[node].r = rec(st.nodes[node].r, sv, attachTo(node, 'r'));
      }
      if (st.auto === false) {
        S('rm_off', `Unwinding at ${N(node)}: autoBalance is false → skip the rebalance.`, M({ hi: [node] }));
        S('rm_h', `updateHeight(node) → height of ${N(node)} is ${setH(node)}.`, M({ hi: [node] }));
        S('rm_ret2', `return node — no rotation (balance factor ${BF(node) > 0 ? '+' : ''}${BF(node)}).`, M({ hi: [node] }));
        return node;
      }
      S('rm_rb', `Unwinding at ${N(node)}: return rebalance(node) — a delete can also unbalance a node.`, M({ hi: [node] }));
      return rebalance(node, attach);
    };
    st.root = rec(st.root, v, attachTo(null, 'l'));
    S('rem', `remove(${v}) finished.`);
  };

  /* ── traversals: every visited value is printed as it is visited ── */
  const traverse = (kind: 'in' | 'pre' | 'post') => {
    const visited: number[] = [];
    const name = { in: 'inorder', pre: 'preorder', post: 'postorder' }[kind];
    S(kind === 'in' ? 'io' : kind === 'pre' ? 'po' : 'pt', `Called ${name}() → ${name}Helper(root).`);
    const rec = (node: number | null) => {
      if (node === null) { S(`${kind}_null`, 'node == nullptr → nothing here, return.'); return; }
      const visit = () => { visited.push(node); S(`${kind}_visit`, `Visit ${N(node)} → print it.`, M({ hi: [node], path: visited.slice() }), String(N(node)), true); };
      if (kind === 'pre') visit();
      S(`${kind}_left`, `At ${N(node)}: go left.`, M({ hi: [node], path: visited.slice() }));
      rec(st.nodes[node].l);
      if (kind === 'in') visit();
      S(`${kind}_right`, `At ${N(node)}: go right.`, M({ hi: [node], path: visited.slice() }));
      rec(st.nodes[node].r);
      if (kind === 'post') visit();
    };
    rec(st.root);
    S(kind === 'in' ? 'io' : kind === 'pre' ? 'po' : 'pt', `${name} done — output: ${visited.map(id => st.nodes[id].v).join(' ')}.`, M({ path: visited.slice() }));
  };

  const levelOrder = () => {
    S('lo', 'Called levelOrder(): visit the tree level by level using a QUEUE.');
    const q: number[] = [];
    const Q = (curr: number | null = null, note?: string): Partial<TreeSnap> => ({ queue: { ids: q.slice(), curr, note } });
    S('lo_init', 'queue<Node*> q; — a brand-new, EMPTY queue is created. Watch the box on the right: it exists only while this function runs.', M({ ...Q() }));
    if (st.root === null) { S('lo_push', 'The tree is empty — nothing to print.'); return; }
    q.push(st.root); const seen: number[] = [];
    S('lo_push', `q.push(root) → the queue now holds [${N(st.root)}].`, M({ hi: [st.root], ...Q(null, `push ${N(st.root)}`) }));
    while (q.length) {
      S('lo_while', `queue is not empty → [${q.map(N).join(', ')}]`, M({ path: seen.slice(), ...Q() }));
      const cur = q.shift() as number; seen.push(cur);
      S('lo_front', `Take ${N(cur)} from the FRONT of the queue (front + pop).`, M({ hi: [cur], path: seen.slice(), ...Q(cur, `pop ${N(cur)}`) }));
      S('lo_print', `Print ${N(cur)}.`, M({ hi: [cur], path: seen.slice(), ...Q(cur) }), String(N(cur)), true);
      const { l, r } = st.nodes[cur];
      if (l !== null) { q.push(l); S('lo_left', `Left child ${N(l)} joins the BACK of the queue.`, M({ hi: [cur, l], path: seen.slice(), ...Q(cur, `push ${N(l)}`) })); }
      if (r !== null) { q.push(r); S('lo_right', `Right child ${N(r)} joins the BACK of the queue.`, M({ hi: [cur, r], path: seen.slice(), ...Q(cur, `push ${N(r)}`) })); }
    }
    S('lo_while', 'queue is empty → loop ends, every node was printed.', M({ path: seen.slice(), ...Q() }));
    S('lo_while', 'levelOrder() returns — the local queue q is destroyed, so its box disappears.', M({ path: seen.slice() }));
  };

  switch (opId) {
    case 'insert': insert(a.value); break;
    case 'remove': remove(a.value); break;
    case 'search': {
      S('se', `Called search(${a.value}).`);
      let cur = st.root; const path: number[] = [];
      S('se_init', 'curr = root.', M({ hi: cur === null ? [] : [cur] }));
      while (cur !== null) {
        S('se_while', `curr = ${N(cur)} (not nullptr) → keep going.`, M({ hi: [cur], path: path.slice() }));
        path.push(cur);
        if (a.value === st.nodes[cur].v) { S('se_found', `${a.value} == ${N(cur)} → FOUND. return true.`, M({ hi: [cur], path: path.slice() }), 'true'); return steps; }
        cur = a.value < st.nodes[cur].v ? st.nodes[cur].l : st.nodes[cur].r;
        S('se_step', `${a.value} is ${cur === null ? '' : ''}${a.value < st.nodes[path[path.length - 1]].v ? 'smaller' : 'bigger'} than ${N(path[path.length - 1])} → move ${a.value < st.nodes[path[path.length - 1]].v ? 'left' : 'right'} to ${N(cur)}.`, M({ hi: cur === null ? [] : [cur], path: path.slice() }));
      }
      S('se_no', `curr is nullptr → ${a.value} is not in the tree. return false.`, M({ path: path.slice() }), 'false');
      break;
    }
    case 'findMin': case 'findMax': {
      const mn = opId === 'findMin';
      const k = mn ? 'mn' : 'mx';
      S(k, `Called ${opId}(): ${mn ? 'the smallest' : 'the biggest'} value is at the far ${mn ? 'left' : 'right'}.`);
      if (st.root === null) { S(`${k}_init`, 'The tree is empty.'); break; }
      let cur = st.root;
      S(`${k}_init`, 'curr = root.', M({ hi: [cur] }));
      for (;;) {
        const nx: number | null = mn ? st.nodes[cur].l : st.nodes[cur].r;
        if (nx === null) break;
        cur = nx;
        S(`${k}_walk`, `go ${mn ? 'left' : 'right'} → ${N(cur)}`, M({ hi: [cur] }));
      }
      S(`${k}_print`, `No ${mn ? 'left' : 'right'} child → ${N(cur)} is the ${mn ? 'minimum' : 'maximum'}.`, M({ hi: [cur] }), String(N(cur)));
      break;
    }
    case 'inorder': traverse('in'); break;
    case 'preorder': traverse('pre'); break;
    case 'postorder': traverse('post'); break;
    case 'levelOrder': levelOrder(); break;
    case 'getHeight': {
      const h = H(st.root);
      S('gh', `getHeight() → return height(root) = ${h}. A tree this balanced never gets taller than about 1.44·log₂(n).`, M({ hi: st.root === null ? [] : [st.root] }), String(h));
      break;
    }
    /* ───────── playground-only operations ───────── */
    case 'modeAvl':
    case 'modeBst': {
      const on = opId === 'modeAvl';
      st.auto = on;
      S('mode', `setAutoBalance(${on}) → autoBalance = ${on}. ${on ? 'From now on every insert / delete rebalances the tree (AVL).' : 'From now on inserts / deletes are plain BST: nothing is rotated, so the tree can become any shape you like.'}`);
      break;
    }
    case 'clear': {
      st.nodes = {}; st.root = null;
      S('mode', 'The tree is empty again. Insert some values to start building.');
      break;
    }
    case 'random': {
      const n = Math.max(1, Math.min(15, a.n || 7));
      st.nodes = {}; st.root = null;
      const vals = new Set<number>();
      while (vals.size < n) vals.add(1 + Math.floor(Math.random() * 99));
      const sil = (node: number | null, v: number): number => {
        if (node === null) return mk(st, v, null, null);
        if (v < st.nodes[node].v) st.nodes[node].l = sil(st.nodes[node].l, v);
        else st.nodes[node].r = sil(st.nodes[node].r, v);
        setH(node);
        return node;
      };
      vals.forEach(v => { st.root = sil(st.root, v); });
      st.auto = false;
      S('mode', `A random plain BST with ${n} nodes was built (autoBalance switched OFF). It is probably lopsided — run “Fix tree” to balance it with rotations.`);
      break;
    }
    case 'exLL': case 'exRR': case 'exLR': case 'exRL': {
      st.nodes = {}; st.root = null;
      const L = (v: number, l: number | null = null, r: number | null = null) => mk(st, v, l, r);
      let name = '';
      if (opId === 'exLL') { name = 'LL (left-left)'; st.root = L(50, L(30, L(20, L(10)), L(40)), L(60)); }
      if (opId === 'exRR') { name = 'RR (right-right)'; st.root = L(50, L(40), L(70, L(60), L(80, null, L(90)))); }
      if (opId === 'exLR') { name = 'LR (left-right)'; st.root = L(50, L(30, L(20), L(40, L(35))), L(60)); }
      if (opId === 'exRL') { name = 'RL (right-left)'; st.root = L(50, L(40), L(70, L(60, L(55)), L(80))); }
      st.auto = false;
      S('mode', `Example loaded: the ${name} case. autoBalance is switched OFF so the tree stays lopsided (node 50 is red). Now run “Fix tree” — it will detect the case and rotate.`);
      break;
    }
    case 'balanceAll': {
      S('bat', 'Called balanceAll(): keep sweeping the tree bottom-up until every node is balanced.');
      let guard = 0, pass = 0;
      const lopsided = (id: number | null): number[] => id === null ? [] : [...lopsided(st.nodes[id].l), ...lopsided(st.nodes[id].r), ...(Math.abs(BF(id)) > 1 ? [id] : [])];
      const balAll = (node: number | null, attach: Attach): number | null => {
        if (node === null) { S('ba_null', 'nullptr → nothing to balance here.'); return null; }
        if (guard++ > 3000) return node;
        S('ba', `balanceAllHelper(${N(node)}): the CHILDREN must be fixed before the node itself.`, M({ hi: [node] }));
        S('ba_l', `Fix the left subtree of ${N(node)} first…`, M({ hi: [node] }));
        st.nodes[node].l = balAll(st.nodes[node].l, attachTo(node, 'l'));
        S('ba_r', `…then the right subtree of ${N(node)}.`, M({ hi: [node] }));
        st.nodes[node].r = balAll(st.nodes[node].r, attachTo(node, 'r'));
        S('ba_rb', `Both children are done → node = rebalance(${N(node)}).`, M({ hi: [node] }));
        let cur = rebalance(node, attach);
        const bf = BF(cur);
        S('ba_again', `abs(balanceFactor(${N(cur)})) > 1 ? → balance factor is ${bf > 0 ? '+' : ''}${bf} → ${Math.abs(bf) > 1 ? 'STILL lopsided (one rotation does not always fully fix a very tall side), so go round again.' : 'fine, move on.'}`, M({ hi: [cur] }));
        if (Math.abs(bf) > 1) cur = balAll(cur, attach) as number;
        return cur;
      };
      for (;;) {
        const bad = lopsided(st.root);
        S('bat_while', bad.length === 0 ? '!isBalanced(root) → false: every node has a balance factor of −1…+1, so we are done.' : `!isBalanced(root) → true: ${bad.length} node${bad.length > 1 ? 's are' : ' is'} still lopsided (red) → sweep the tree${pass ? ' again' : ''}.`, M({ hi: bad }));
        if (bad.length === 0 || pass++ >= 40 || guard > 3000) break;
        S('bat', `Sweep ${pass}: root = balanceAllHelper(root).`);
        st.root = balAll(st.root, attachTo(null, 'l'));
      }
      break;
    }
    case 'rotRight':
    case 'rotLeft': {
      const right = opId === 'rotRight';
      const v = a.value;
      S('rat', `Called rotateAt(${v}, ${right ? 'true → RIGHT' : 'false → LEFT'}) → root = rotateAtHelper(root, ${v}, ${right}).`);
      const rec = (node: number | null, attach: Attach): number | null => {
        if (node === null) { S('ra_null', `nullptr → there is no node ${v} in this tree, nothing is rotated.`); return null; }
        S('ra', `rotateAtHelper at ${N(node)}.`, M({ hi: [node] }));
        if (v < st.nodes[node].v) {
          S('ra_l', `${v} < ${N(node)} → go LEFT.`, M({ hi: [node] }));
          st.nodes[node].l = rec(st.nodes[node].l, attachTo(node, 'l'));
          return node;
        }
        if (v > st.nodes[node].v) {
          S('ra_r', `${v} > ${N(node)} → go RIGHT.`, M({ hi: [node] }));
          st.nodes[node].r = rec(st.nodes[node].r, attachTo(node, 'r'));
          return node;
        }
        const has = right ? st.nodes[node].l !== null : st.nodes[node].r !== null;
        if (!has) {
          S('ra_none', `Found ${v}, but it has no ${right ? 'left' : 'right'} child, so there is nothing that could move up. Nothing is rotated.`, M({ hi: [node] }));
          return node;
        }
        S(right ? 'ra_do_r' : 'ra_do_l', `Found ${v} and it has a ${right ? 'left' : 'right'} child → ${right ? 'rotateRight' : 'rotateLeft'}(${v}).`, M({ hi: [node] }));
        overlay = { banner: { tag: '↻', title: 'Manual rotation', detail: `You asked for a ${right ? 'RIGHT' : 'LEFT'} rotation at ${v}. The tree does not have to be unbalanced: a rotation never breaks the BST order, it only changes the SHAPE (and so the heights).`, rotation: `${right ? 'rotateRight' : 'rotateLeft'} at ${v}` } };
        const res = right ? rotateRight(node, attach) : rotateLeft(node, attach);
        overlay = {};
        return res;
      };
      st.root = rec(st.root, attachTo(null, 'l'));
      S('rat', 'rotateAt() finished.');
      break;
    }
    default: break;
  }
  return steps;
}

export const avlLab: Lab = {
  id: 'avl',
  title: 'AVL Tree',
  icon: '⚖️',
  className: 'AVL',
  blurb: 'A BST that keeps itself balanced: every node tracks its height, and any node with a balance factor outside −1…+1 is fixed with one or two rotations (LL, RR, LR, RL).',
  code: avl.code,
  marks: avl.marks,
  ops: [
    { id: 'insert', label: 'Insert (rebalances with rotations)', sig: 'void insert(int value)', params: [{ name: 'value', label: 'value', def: 5 }], big: 'O(log n)' },
    { id: 'remove', label: 'Remove (rebalances with rotations)', sig: 'void remove(int value)', params: [{ name: 'value', label: 'value', def: 40 }], big: 'O(log n)' },
    { id: 'search', label: 'Search', sig: 'bool search(int value)', params: [{ name: 'value', label: 'value', def: 25 }], big: 'O(log n)' },
    { id: 'findMin', label: 'Find minimum', sig: 'void findMin()', params: [], big: 'O(log n)' },
    { id: 'findMax', label: 'Find maximum', sig: 'void findMax()', params: [], big: 'O(log n)' },
    { id: 'inorder', label: 'Inorder traversal (sorted order)', sig: 'void inorder()', params: [], big: 'O(n)' },
    { id: 'preorder', label: 'Preorder traversal', sig: 'void preorder()', params: [], big: 'O(n)' },
    { id: 'postorder', label: 'Postorder traversal', sig: 'void postorder()', params: [], big: 'O(n)' },
    { id: 'levelOrder', label: 'Level-order traversal (BFS)', sig: 'void levelOrder()', params: [], big: 'O(n)' },
    { id: 'getHeight', label: 'Height of the tree', sig: 'int getHeight()', params: [], big: 'O(1)' },
  ],
  init: init as () => unknown,
  snapshot: (st: unknown) => avlSnap(st as AState),
  run: (st: unknown, opId: string, a: Record<string, number>) => markBumps(holdNewNodes(runAvl(st as AState, opId, a))),
};


/* ══════════════════════════════════════════════════════════════════════════
   TREE PLAYGROUND — build ANY tree yourself, switch AVL on / off, and watch the rotations
   ══════════════════════════════════════════════════════════════════════════ */
export const treePlayLab: Lab = {
  id: 'treeplay',
  title: 'Tree Playground',
  icon: '🧪',
  className: 'Tree',
  blurb: 'Build your own tree. With autoBalance OFF it is a plain BST: insert in any order to make any shape (even a straight line). Then “Fix tree” rotates it step by step — or force a single rotation at any node. With autoBalance ON every insert and delete rotates by itself, exactly like the AVL lab. Try an example (LL / RR / LR / RL) to see each case.',
  code: play.code,
  marks: play.marks,
  ops: [
    { id: 'insert', label: 'Insert (follows the autoBalance switch)', sig: 'void insert(int value)', params: [{ name: 'value', label: 'value', def: 50 }], big: 'O(log n)' },
    { id: 'remove', label: 'Delete (follows the autoBalance switch)', sig: 'void remove(int value)', params: [{ name: 'value', label: 'value', def: 50 }], big: 'O(log n)' },
    { id: 'modeBst', label: 'Switch autoBalance OFF (plain BST)', sig: 'void setAutoBalance(false)', params: [], big: 'O(1)' },
    { id: 'modeAvl', label: 'Switch autoBalance ON (AVL)', sig: 'void setAutoBalance(true)', params: [], big: 'O(1)' },
    { id: 'balanceAll', label: 'Fix tree (rotate everything that is unbalanced)', sig: 'void balanceAll()', params: [], big: 'O(n)' },
    { id: 'rotRight', label: 'Rotate RIGHT at a node', sig: 'void rotateAt(int value, true)', params: [{ name: 'value', label: 'node value', def: 50 }], big: 'O(log n)' },
    { id: 'rotLeft', label: 'Rotate LEFT at a node', sig: 'void rotateAt(int value, false)', params: [{ name: 'value', label: 'node value', def: 50 }], big: 'O(log n)' },
    { id: 'exLL', label: 'Example: LL case (needs 1 right rotation)', sig: 'load example (plain BST)', params: [], big: 'O(1)' },
    { id: 'exRR', label: 'Example: RR case (needs 1 left rotation)', sig: 'load example (plain BST)', params: [], big: 'O(1)' },
    { id: 'exLR', label: 'Example: LR case (needs 2 rotations)', sig: 'load example (plain BST)', params: [], big: 'O(1)' },
    { id: 'exRL', label: 'Example: RL case (needs 2 rotations)', sig: 'load example (plain BST)', params: [], big: 'O(1)' },
    { id: 'random', label: 'Random plain BST', sig: 'build n random values (plain BST)', params: [{ name: 'n', label: 'how many', def: 7 }], big: 'O(n log n)' },
    { id: 'clear', label: 'Clear the tree', sig: 'empty the tree', params: [], big: 'O(1)' },
    { id: 'search', label: 'Search', sig: 'bool search(int value)', params: [{ name: 'value', label: 'value', def: 25 }], big: 'O(h)' },
    { id: 'inorder', label: 'Inorder traversal (sorted order)', sig: 'void inorder()', params: [], big: 'O(n)' },
    { id: 'levelOrder', label: 'Level-order traversal (BFS)', sig: 'void levelOrder()', params: [], big: 'O(n)' },
    { id: 'getHeight', label: 'Height of the tree', sig: 'int getHeight()', params: [], big: 'O(1)' },
  ],
  init: (): AState => ({ nodes: {}, root: null, auto: true }),
  snapshot: (st: unknown) => avlSnap(st as AState),
  run: (st: unknown, opId: string, a: Record<string, number>) => markBumps(holdNewNodes(runAvl(st as AState, opId, a, play.marks))),
};
