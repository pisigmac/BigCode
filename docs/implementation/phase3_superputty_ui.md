# Phase 3 Implementation Plan: SuperPuTTY UI & Controls

## 🎯 Goal
Build the SuperPuTTY-style desktop cockpit interface: Hierarchical Session Tree Sidebar, Quick Connect Bar, Multi-Session Command Broadcast Bar, and Tabbed/Tiled Docking Workspace.

---

## 🛠️ Step-by-Step Implementation Steps

### Step 3.1: Hierarchical Session Tree Sidebar (`src/client/components/SessionTreeSidebar.tsx`)
1. Create recursive folder tree component rendering session categories (`Production`, `Staging`, `Docker`, `Local`).
2. Add search filter box for instant session filtering by name or IP address.
3. Add 1-click connect actions (double-clicking session launches terminal tab).
4. Add right-click context menu (`Connect`, `Edit Session`, `Duplicate`, `Delete`).

### Step 3.2: Quick Connect Bar (`src/client/components/QuickConnectBar.tsx`)
1. Create top bar with protocol selector (`ssh://`, `docker://`, `k8s://`, `local://`) and connection string input.
2. Add `Connect ⚡` button triggering instant PTY session creation without needing a saved vault profile.

### Step 3.3: Multi-Session Command Broadcast Bar (`src/client/components/BroadcastBar.tsx`)
1. Create top broadcast input box supporting target selection:
   - `All Open Tabs`
   - `Selected Folder Group` (e.g. `Production_Datacenter`)
   - `Manual Selection`
2. Add `Send Broadcast` button piping input text to targeted PTY WebSocket streams simultaneously.

### Step 3.4: Tabbed & Tiled Docking Workspace (`src/client/components/DockingWorkspace.tsx`)
1. Integrate tabbed container engine supporting drag-and-drop tab reordering.
2. Support horizontal and vertical flex pane splits (`+ Split Right`, `+ Split Down`).
3. Add floating window popout button (`↗ Popout Window`) opening standalone Electron browser windows for multi-monitor setups.
4. Save tab layout and split state to SQLite database on change (`database.ts`).

### Step 3.5: Verification Checkpoint
- Test UI layout responsiveness across different screen sizes.
- Verify drag-and-drop tab reordering, split creation, and broadcast bar event dispatch.
