using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Further.Steam.Migrations
{
    /// <inheritdoc />
    public partial class AddInstalledFieldToUserGame : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "Installed",
                table: "UserGames",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Installed",
                table: "UserGames");
        }
    }
}
