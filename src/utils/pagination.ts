import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type EmbedBuilder,
  type Message,
  type MessageComponentInteraction,
} from "discord.js";

export async function paginateEmbeds(
  message: Message,
  embeds: EmbedBuilder[],
  ownerId: string,
  timeoutMs = 120_000,
): Promise<void> {
  if (embeds.length <= 1) {
    await message.reply({ embeds: [embeds[0]] });
    return;
  }

  let page = 0;
  const row = () =>
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("gluttony:page:prev")
        .setLabel("◀")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page === 0),
      new ButtonBuilder()
        .setCustomId("gluttony:page:next")
        .setLabel("▶")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(page === embeds.length - 1),
      new ButtonBuilder()
        .setCustomId("gluttony:page:close")
        .setLabel("✕")
        .setStyle(ButtonStyle.Danger),
    );

  const sent = await message.reply({
    embeds: [embeds[page].setFooter({ text: `Page ${page + 1}/${embeds.length}` })],
    components: [row()],
  });

  const collector = sent.createMessageComponentCollector({
    filter: (i: MessageComponentInteraction) => i.user.id === ownerId,
    time: timeoutMs,
  });

  collector.on("collect", async (i) => {
    if (i.customId === "gluttony:page:close") {
      await i.update({ components: [] });
      collector.stop();
      return;
    }
    if (i.customId === "gluttony:page:prev" && page > 0) page--;
    if (i.customId === "gluttony:page:next" && page < embeds.length - 1) page++;
    await i.update({
      embeds: [embeds[page].setFooter({ text: `Page ${page + 1}/${embeds.length}` })],
      components: [row()],
    });
  });

  collector.on("end", async () => {
    try {
      await sent.edit({ components: [] });
    } catch {
      /* message may be deleted */
    }
  });
}
