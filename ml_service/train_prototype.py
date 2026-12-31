"""
Exact prototype reproduction from the dissertation:
"AI for Crop Yield Prediction using Weather and Soil Data"
by Amit, B.Tech CSE (AI & ML), KCC Institute of Technology and Management, Gr. Noida.
"""

import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression

data = {
    "Temperature": [25, 28, 23, 30, 27, 26, 29, 31],   # °C
    "Rainfall": [200, 180, 220, 150, 210, 205, 190, 170],  # mm
    "Soil_pH": [6.5, 6.8, 6.2, 7.0, 6.4, 6.6, 6.7, 6.3],   # pH
    "Soil_Moisture": [35, 40, 32, 28, 36, 37, 33, 30],     # %
    "Yield": [3.2, 3.5, 3.0, 2.8, 3.4, 3.3, 3.1, 2.9],     # tons/hectare
}

df = pd.DataFrame(data)

X = df[["Temperature", "Rainfall", "Soil_pH", "Soil_Moisture"]]
y = df["Yield"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, random_state=42
)

model = LinearRegression()
model.fit(X_train, y_train)

new_data = pd.DataFrame({
    "Temperature": [27],
    "Rainfall": [200],
    "Soil_pH": [6.5],
    "Soil_Moisture": [34],
})

predicted_yield = model.predict(new_data)
print("Predicted Crop Yield:", round(float(predicted_yield[0]), 2), "tons/hectare")
