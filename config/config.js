require("dotenv").config();

const useUrl = process.env.POSTGRES_URL ? "POSTGRES_URL" : (process.env.DATABASE_URL ? "DATABASE_URL" : null);

const development = useUrl
  ? {
      use_env_variable: useUrl,
      dialect: "postgres",
      dialectOptions: {
        ssl: {
          require: true,
          rejectUnauthorized: false
        }
      }
    }
  : {
      username: process.env.DB_USER || "postgres",
      password: process.env.DB_PASS || "",
      database: process.env.DB_DATABASE || "soundvault_db",
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT) || 5432,
      dialect: process.env.DB_DIALECT || "postgres"
    };

const production = {
  use_env_variable: useUrl || "POSTGRES_URL",
  dialect: "postgres",
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  }
};

module.exports = {
  development,
  production
};
