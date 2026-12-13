class_name TabletApp
extends Control
## Base class for a screen application.
##
## Any Control scene can be shown on the tablet; deriving from TabletApp is
## optional and only adds lifecycle hooks and a title for the shell to display.

signal navigate(app_id: StringName)

@export var app_id: StringName = &"app"
@export var app_title: String = "Application"
@export var app_subtitle: String = ""

var shell: Control


func on_show() -> void:
	pass


func on_hide() -> void:
	pass


func go(app_id: StringName) -> void:
	navigate.emit(app_id)
