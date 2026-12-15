module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    "User",
    {
      id_user: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
      },
      nama_lengkap: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      email: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true
      },
      password_hash: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      no_telepon: {
        type: DataTypes.STRING(20),
        allowNull: false
      },
      role: {
        type: DataTypes.STRING(10),
        allowNull: false,
        defaultValue: "USER",
        validate: {
          isIn: [["ADMIN", "USER"]]
        }
      },
      refresh_token: {
        type: DataTypes.STRING(512),
        allowNull: true
      },
      created_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW
      }
    },
    {
      tableName: "users",
      timestamps: false
    }
  );

  User.associate = (models) => {
    User.hasMany(models.AudioBrand, {
      foreignKey: "created_by",
      as: "createdBrands"
    });
    User.hasMany(models.ListingItem, {
      foreignKey: "seller_id",
      as: "listings"
    });
    User.hasMany(models.TransactionOffer, {
      foreignKey: "buyer_id",
      as: "offers"
    });
    User.hasMany(models.Wishlist, {
      foreignKey: "user_id",
      as: "wishlists"
    });
  };

  return User;
};
