import * as Core from "../../index.js";
import { type Module as DiscordModule } from "../discord/index.js";
import { GuildStateManager } from "./managers/guild.js";
import SlashCommandGet from "./slash-commands/get.js";
import SlashCommandSet from "./slash-commands/set.js";

import {
	type Guild,
	PermissionFlagsBits,
	GatewayIntentBits,
	Partials,
} from "discord.js";

export const DISCORD_MODULE_NAME = "discord" as const;

export class Module {
	readonly name = "discord-reaction-autorole" as const;
	readonly data: Data;
	readonly log: Core.ModuleLogFunctions;
	readonly core: Core.Core;
	readonly discord: DiscordModule;
	readonly guilds: GuildStateManager;

	isAllowedInGuild(guild: Guild) {
		return this.discord.slashCommands.isCommandInGuildAllowed(SlashCommandGet().name, guild.id);
	}

	constructor() {
		//throw new Error("nope.");

		Core.default.modules.setReadonlyFields(this, {core: Core.default});
		this.core.modules.instances.delete(this);
		this.core.modules.onInitialize<DiscordModule>(this, DISCORD_MODULE_NAME, "before", module => this.beforeDiscordInitialize(module));
	}

	protected beforeDiscordInitialize(discord: DiscordModule) {
		this.core.modules.setReadonlyFields(this, {
			data: new Data(this),
			log: this.core.log.makeFunctions(this.name),
			core: this.core,
			discord,
			guilds: new GuildStateManager(),
		});
		this.data.initialize();

		this.discord
			.on("clientCreation", d => d
				.addPermissions(PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ViewChannel)
				.addIntents(GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildMessageReactions)
				.addPartials(Partials.Channel, Partials.Message, Partials.Reaction)
			)
			.on("afterClientCreation", () => this.afterDiscordClientCreation());

		this.core.modules.instances.add(this);
	}

	protected afterDiscordClientCreation() {
		SlashCommandGet();
		SlashCommandSet();
		this.guilds.registerDiscordCallbacks();
	}
}

export class Data extends Core.BaseData {
	/** If this `true`, next call of {@link save()} will save data */
	needsSave = false;

	protected module: Module;

	initialize() {
		const json = this.getSavedFields();
		this.needsSave = true;

		this.needsSave = this.registerFieldArray(json, "guilds",
			savedValue => this.module.guilds.fromJSON(savedValue),
			() => this.module.guilds.toJSON(),
		);

		this.save();
		return this;
	}

	async save(force?: boolean) {
		if (force || this.needsSave) {
			await super.save();
			this.needsSave = false;
		}
	}
}

export default new Module();

export * from "./managers/guild.js";