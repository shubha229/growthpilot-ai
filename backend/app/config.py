from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "GrowthPilot AI"
    environment: str = "development"
    database_url: str = "sqlite:///./growthpilot.db"
    jwt_secret_key: str = "development-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 4320
    openai_api_key: str = ""
    cors_origins: str = ""
    admin_emails: str = ""
    razorpay_mode: str = "test"
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    razorpay_plan_pro_monthly_id: str = ""
    razorpay_plan_pro_annual_id: str = ""
    razorpay_plan_business_monthly_id: str = ""
    razorpay_plan_business_annual_id: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
