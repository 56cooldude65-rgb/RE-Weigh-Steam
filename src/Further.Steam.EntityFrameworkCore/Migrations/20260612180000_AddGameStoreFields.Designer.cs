using System;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using Further.Steam.EntityFrameworkCore;

#nullable disable

namespace Further.Steam.Migrations
{
    [DbContext(typeof(SteamDbContext))]
    [Migration("20260612180000_AddGameStoreFields")]
    partial class AddGameStoreFields
    {
        /// <inheritdoc />
        protected override void BuildTargetModel(ModelBuilder modelBuilder)
        {
#pragma warning disable 612, 618
            modelBuilder
                .HasAnnotation("_Abp_DatabaseProvider", "EntityFrameworkCore.SqlServer")
                .HasAnnotation("ProductVersion", "10.0.2");

            // Note: This is a simplified snapshot. The full model snapshot
            // is in SteamDbContextModelSnapshot.cs which already includes the base model.
            // This migration only adds the new columns.
#pragma warning restore 612, 618
        }
    }
}
