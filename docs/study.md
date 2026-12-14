# AICE 암기 카드

문제를 누르면 정답이 펼쳐집니다. 학습 기록은 앱에서 저장할 수 있습니다.

## 라이브러리 기초

<details>
<summary>1. NumPy를 np라는 별칭으로 불러오세요.</summary>

```python
import numpy as np
```

</details>

<details>
<summary>2. pandas를 pd라는 별칭으로 불러오세요.</summary>

```python
import pandas as pd
```

</details>

<details>
<summary>3. CSV 파일을 데이터프레임으로 읽으세요.</summary>

```python
df = pd.read_csv('data.csv')
```

</details>

<details>
<summary>4. 데이터의 처음 5개 행을 확인하세요.</summary>

```python
df.head()
```

</details>

<details>
<summary>5. 데이터프레임의 행과 열 개수를 확인하세요.</summary>

```python
df.shape
```

</details>

<details>
<summary>6. 각 열의 자료형과 비어 있지 않은 값의 수를 확인하세요.</summary>

```python
df.info()
```

</details>

<details>
<summary>7. 수치형 열의 요약 통계를 확인하세요.</summary>

```python
df.describe()
```

</details>

<details>
<summary>8. 리스트 [1, 2, 3]을 NumPy 배열로 만드세요.</summary>

```python
arr = np.array([1, 2, 3])
```

</details>

<details>
<summary>9. 데이터프레임의 열 이름을 확인하세요.</summary>

```python
df.columns
```

</details>

<details>
<summary>10. 위치 인덱스로 첫 번째 행을 선택하세요.</summary>

```python
df.iloc[0]
```

</details>

## 데이터 전처리

<details>
<summary>11. 열별 결측값 개수를 확인하세요.</summary>

```python
df.isna().sum()
```

</details>

<details>
<summary>12. 결측값이 있는 행을 제거하세요.</summary>

```python
df = df.dropna()
```

</details>

<details>
<summary>13. age 열의 결측값을 중앙값으로 채우세요.</summary>

```python
df['age'] = df['age'].fillna(df['age'].median())
```

</details>

<details>
<summary>14. 중복된 행을 제거하세요.</summary>

```python
df = df.drop_duplicates()
```

</details>

<details>
<summary>15. city 열을 원-핫 인코딩하세요.</summary>

```python
df = pd.get_dummies(df, columns=['city'])
```

</details>

<details>
<summary>16. id 열을 삭제하세요.</summary>

```python
df = df.drop(columns=['id'])
```

</details>

<details>
<summary>17. age 열을 정수형으로 변환하세요.</summary>

```python
df['age'] = df['age'].astype(int)
```

</details>

<details>
<summary>18. score 열을 기준으로 내림차순 정렬하세요.</summary>

```python
df = df.sort_values('score', ascending=False)
```

</details>

<details>
<summary>19. 학습 데이터를 표준화하고 같은 기준으로 테스트 데이터를 변환하세요.</summary>

```python
from sklearn.preprocessing import StandardScaler
scaler = StandardScaler()
X_train = scaler.fit_transform(X_train)
X_test = scaler.transform(X_test)
```

</details>

<details>
<summary>20. target 열을 특성과 정답으로 분리하세요.</summary>

```python
X = df.drop(columns=['target'])
y = df['target']
```

</details>

## 데이터 시각화

<details>
<summary>21. pyplot을 plt라는 별칭으로 불러오세요.</summary>

```python
import matplotlib.pyplot as plt
```

</details>

<details>
<summary>22. seaborn을 sns라는 별칭으로 불러오세요.</summary>

```python
import seaborn as sns
```

</details>

<details>
<summary>23. age 열의 분포를 히스토그램으로 그리세요.</summary>

```python
sns.histplot(data=df, x='age')
```

</details>

<details>
<summary>24. age와 income의 관계를 산점도로 그리세요.</summary>

```python
sns.scatterplot(data=df, x='age', y='income')
```

</details>

<details>
<summary>25. 수치형 열의 상관계수를 히트맵으로 표시하세요.</summary>

```python
sns.heatmap(df.corr(numeric_only=True), annot=True)
```

</details>

<details>
<summary>26. score 열의 이상치를 상자 그림으로 살펴보세요.</summary>

```python
sns.boxplot(data=df, y='score')
```

</details>

<details>
<summary>27. city별 데이터 개수를 막대그래프로 나타내세요.</summary>

```python
sns.countplot(data=df, x='city')
```

</details>

<details>
<summary>28. 그래프의 제목을 'Score'로 지정하세요.</summary>

```python
plt.title('Score')
```

</details>

<details>
<summary>29. 날짜에 따른 sales 변화를 선 그래프로 그리세요.</summary>

```python
sns.lineplot(data=df, x='date', y='sales')
```

</details>

<details>
<summary>30. 그래프를 PNG 파일로 저장하세요.</summary>

```python
plt.savefig('chart.png', bbox_inches='tight')
```

</details>

## 머신러닝

<details>
<summary>31. 데이터를 8:2 비율로 학습용과 평가용으로 나누세요.</summary>

```python
from sklearn.model_selection import train_test_split
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)
```

</details>

<details>
<summary>32. 선형 회귀 모델을 생성하세요.</summary>

```python
from sklearn.linear_model import LinearRegression
model = LinearRegression()
```

</details>

<details>
<summary>33. 로지스틱 회귀 모델을 생성하세요.</summary>

```python
from sklearn.linear_model import LogisticRegression
model = LogisticRegression(max_iter=1000)
```

</details>

<details>
<summary>34. 학습 데이터로 모델을 훈련하세요.</summary>

```python
model.fit(X_train, y_train)
```

</details>

<details>
<summary>35. 학습한 모델로 테스트 데이터의 값을 예측하세요.</summary>

```python
y_pred = model.predict(X_test)
```

</details>

<details>
<summary>36. 분류 모델의 정확도를 계산하세요.</summary>

```python
from sklearn.metrics import accuracy_score
accuracy_score(y_test, y_pred)
```

</details>

<details>
<summary>37. 실제값과 예측값의 평균 절대 오차를 계산하세요.</summary>

```python
from sklearn.metrics import mean_absolute_error
mean_absolute_error(y_test, y_pred)
```

</details>

<details>
<summary>38. 결정 트리 분류 모델을 생성하세요.</summary>

```python
from sklearn.tree import DecisionTreeClassifier
model = DecisionTreeClassifier(random_state=42)
```

</details>

<details>
<summary>39. 랜덤 포레스트 분류 모델을 생성하세요.</summary>

```python
from sklearn.ensemble import RandomForestClassifier
model = RandomForestClassifier(random_state=42)
```

</details>

<details>
<summary>40. 분류 결과의 혼동 행렬을 구하세요.</summary>

```python
from sklearn.metrics import confusion_matrix
confusion_matrix(y_test, y_pred)
```

</details>
