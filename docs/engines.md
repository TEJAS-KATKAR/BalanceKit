# Use the balance data in a game

In **Scenario editor**, choose **Engine export** to download a `.balancekit` file named after the scenario, such as `tideglass-harbor.balancekit`. Save JSON separately to keep the editable scenario. To automate the export from a shell that writes UTF-8, use:

```sh
node cli.js export examples/harbor.json > harbor.balancekit
```

On Windows PowerShell 5, use a UTF-8 writer instead of its default UTF-16 redirection. For example, this Node command works across platforms.

```sh
node -e "require('node:fs').writeFileSync('harbor.balancekit',JSON.stringify(require('./exchange').encode(require('./examples/harbor.json'))))"
```

The file is UTF-8 JSON. Load files from a trusted build of your game. The adapters do basic format and reference checks, and assume the exporter has already validated the project. They do not execute scripts from imported data. Importing updates runtime parameters. Your game controls timing, rewards, save state and how to evaluate choices.

## Godot 4

1. Copy [addons/balancekit](../integrations/godot/addons/balancekit) under your project's addons directory. Let the editor register the BalanceKit class.
2. Copy harbor.balancekit into the project root. Include *.balancekit in the export preset's non-resource file filter so the data ships with the game.
3. Load it in a script:

```gdscript
var project = BalanceKit.from_file("res://harbor.balancekit")
if project != null:
    print(project.cost("ferry"))
    print(project.route("reef", false))
    print(project.draw("cache", 0.2, 4).name)
```

Expected output is 1150, ferry and Opal. The loader returns null for a missing file or an unrecognized project format. The headless fixture was run with Godot 4.8.

## Unity

1. Copy the [Unity integration](../integrations/unity) into Assets/BalanceKit, keeping the Editor directory separate from Runtime. The importer uses UnityEditor.AssetImporters.
2. Drag harbor.balancekit into Assets. After compilation, the importer creates a BalanceProject asset. Reference the asset on a MonoBehaviour.

```csharp
using UnityEngine;

public class HarborProbe : MonoBehaviour {
    public BalanceKit.BalanceProject project;
    void Start() {
        var data = project.data;
        Debug.Log(data.Get("ferry").Cost());
        Debug.Log(data.Get("reef").Route(false));
        Debug.Log(data.Get("cache").Draw(0.2, 4).name);
    }
}
```

Save the file as HarborProbe.cs, attach it to a scene object and assign the imported project. Enter Play mode and expect the same three outputs. Replace the file and reimport to update the data. The C# importer and asset reader have passed a .NET test harness with editor and JSON API doubles. Verify native Unity serialization and reimport in your editor version.

## Roblox Studio

1. In a blank test place, paste [ImportBalanceKit.plugin.luau](../integrations/roblox/ImportBalanceKit.plugin.luau) into a Script and use Save as Local Plugin. Remove the test script from the place after saving the plugin. See the [Studio plugin guide](https://create.roblox.com/docs/studio/plugins).
2. Choose the BalanceKit import button in Plugins. Pick harbor.balancekit. The plugin adds a new server-only StringValue named BalanceProject to ServerStorage. Repeat imports use new numbered names. It never overwrites existing objects. Undo reverses the recorded addition.
3. Create a ModuleScript named BalanceKit under ServerStorage and paste the [runtime module](../integrations/roblox/BalanceKit.luau). Call it from a server Script:

```lua
local storage = game:GetService("ServerStorage")
local BalanceKit = require(storage:WaitForChild("BalanceKit"))
local project = BalanceKit.fromJSON(storage:WaitForChild("BalanceProject").Value)
print(project:cost("ferry"))
print(project:route("reef", false))
print(project:draw("cache", 0.2, 4).name)
```

Expect 1150, ferry and Opal. The module passed Luau CLI tests and the plugin passed a simulated host test. Validate the file dialog, ServerStorage addition and undo in Studio before using a real place.

## Runtime contract

The version is stored in format as balancekit/v1. The payload contains title, start, currencies and nodes, with no checks, seeds, player profiles or editor coordinates. Node IDs and route links are preserved. A progression node includes costs indexed by level starting at 1 in all three public helpers. A loot node includes cumulative probability thresholds. Draw takes a uniform number in [0,1) and prior consecutive misses. Track misses in the game and reset to zero on the last item. Omitted next or fail routes return an empty string in C# and Godot or nil in Luau. Gameplay logic should decide whether that terminal route represents defeat or completion.

## Repeat the cross-runtime checks

Use Node 20+ and select any combination of targets. Set GODOT_BIN to an absolute Godot 4 executable, LUAU_BIN to the Luau CLI, or CSC_BIN to the Windows .NET Framework C# compiler with System.Web.Extensions. The script writes isolated test fixtures under the operating system temp directory.

```sh
node scripts/engines/verify.cjs luau unity godot
```

The Luau harness uses a generated table literal for the runtime test. A separate simulated plugin host checks naming and history. The Unity harness compiles both integration sources with test doubles. The Godot check loads actual exported files using the engine. Do not copy these test doubles into a game.
