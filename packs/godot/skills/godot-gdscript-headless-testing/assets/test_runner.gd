# Headless test runner: runs every res://tests/test_*.gd and exits 1 when anything fails.
# Adapted from awesome-gamedev-agent-skills (Apache-2.0); modified by rigorkit.
#
# Copy this file to <project>/tests/test_runner.gd, then:
#   godot --headless --path <project> --import        (once on a fresh checkout)
#   godot --headless --path <project> --script res://tests/test_runner.gd
# A test file is a script with `func run(t) -> bool`. Call t.expect(condition, label) or
# t.expect_eq(actual, expected, label) and end with `return true`. A test that dies on a
# runtime error never reaches `return true`, so it is counted as "did not finish".
# Do not use bare assert(): on some versions a failed assert stops the runner before quit()
# (reported for 4.7, unverified; on 4.8 the run ended with an engine error and no results line).
# Test files extend RefCounted (the default); a Node test must be freed before the runner quits.
extends SceneTree

const TEST_DIR := "res://tests"

var passed := 0
var failed := 0


func _initialize() -> void:
	var files: Array[String] = []
	for file in DirAccess.get_files_at(TEST_DIR):
		if file.begins_with("test_") and file.ends_with(".gd") and file != "test_runner.gd":
			files.append(file)
	files.sort()
	for file in files:
		await _run_file(TEST_DIR.path_join(file))
	print("Results: %d passed, %d failed" % [passed, failed])
	quit(1 if failed > 0 else 0)


func _run_file(path: String) -> void:
	var script := load(path) as Script
	if script == null or not script.can_instantiate():
		_fail("%s: could not load" % path)
		return
	var test = script.new()
	if not test.has_method("run"):
		_fail("%s: has no run(t) method" % path)
		return
	var ok = await test.run(self)
	if ok != true:
		_fail("%s: did not finish (runtime error?)" % path)


func expect(condition: bool, label: String) -> void:
	if condition:
		passed += 1
		print("PASS ", label)
	else:
		_fail(label)


func expect_eq(actual, expected, label: String) -> void:
	if actual == expected:
		passed += 1
		print("PASS ", label)
	else:
		_fail("%s: expected %s, got %s" % [label, expected, actual])


func _fail(message: String) -> void:
	failed += 1
	printerr("FAIL ", message)
