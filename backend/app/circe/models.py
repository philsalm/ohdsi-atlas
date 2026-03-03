"""Full CIRCE Pydantic type hierarchy for cohort expression definitions.

NOTE: Python 3.14 (PEP 649) deferred annotations break Pydantic models where
field names match class names (e.g. ConditionOccurrence: Optional[ConditionOccurrence]).
All such classes use an underscore prefix internally; public aliases are exported at bottom.
"""

from typing import Optional, List, Literal
from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Primitive range types  (no field/class name conflicts here)
# ---------------------------------------------------------------------------

class NumericRange(BaseModel):
    Value: float
    Extent: Optional[float] = None
    Op: Literal["lt", "lte", "eq", "gte", "gt", "bt"] = "gte"


class DateRange(BaseModel):
    Value: str  # ISO date string e.g. "2010-01-01"
    Extent: Optional[str] = None
    Op: Literal["lt", "lte", "eq", "gte", "gt", "bt"] = "gte"


# ---------------------------------------------------------------------------
# Concept set types
# ---------------------------------------------------------------------------

class ConceptSetItem(BaseModel):
    concept_id: int
    concept_name: str = ""
    domain_id: str = ""
    vocabulary_id: str = ""
    isExcluded: bool = False
    includeDescendants: bool = False
    includeMapped: bool = False


class ConceptSetExpression(BaseModel):
    items: List[ConceptSetItem] = Field(default_factory=list)


class ConceptSet(BaseModel):
    id: int
    name: str
    expression: ConceptSetExpression = Field(default_factory=ConceptSetExpression)


# ---------------------------------------------------------------------------
# Domain criteria — all prefixed with _ to avoid Criterion field name clash
# ---------------------------------------------------------------------------

class _CondOcc(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    OccurrenceEndDate: Optional[DateRange] = None
    OccurrenceCount: Optional[NumericRange] = None
    First: bool = False
    ConditionType: Optional[List[int]] = None
    StopReason: Optional[str] = None

ConditionOccurrence = _CondOcc


class _DrugExp(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    OccurrenceEndDate: Optional[DateRange] = None
    OccurrenceCount: Optional[NumericRange] = None
    First: bool = False
    DrugType: Optional[List[int]] = None
    Quantity: Optional[NumericRange] = None
    DaysSupply: Optional[NumericRange] = None

DrugExposure = _DrugExp


class _Meas(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    OccurrenceCount: Optional[NumericRange] = None
    First: bool = False
    MeasurementType: Optional[List[int]] = None
    Operator: Optional[List[int]] = None
    ValueAsNumber: Optional[NumericRange] = None
    ValueAsConcept: Optional[List[int]] = None
    RangeLow: Optional[NumericRange] = None
    RangeHigh: Optional[NumericRange] = None

Measurement = _Meas


class _Obs(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    OccurrenceCount: Optional[NumericRange] = None
    First: bool = False
    ObservationType: Optional[List[int]] = None
    ValueAsNumber: Optional[NumericRange] = None
    ValueAsConcept: Optional[List[int]] = None
    ValueAsString: Optional[str] = None

Observation = _Obs


class _Visit(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    OccurrenceEndDate: Optional[DateRange] = None
    OccurrenceCount: Optional[NumericRange] = None
    First: bool = False
    VisitType: Optional[List[int]] = None

VisitOccurrence = _Visit


class _Death(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    First: bool = False
    DeathType: Optional[List[int]] = None

Death = _Death


class _Proc(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    OccurrenceCount: Optional[NumericRange] = None
    First: bool = False
    ProcedureType: Optional[List[int]] = None

ProcedureOccurrence = _Proc


class _Device(BaseModel):
    CodesetId: Optional[int] = None
    OccurrenceStartDate: Optional[DateRange] = None
    OccurrenceEndDate: Optional[DateRange] = None
    OccurrenceCount: Optional[NumericRange] = None
    First: bool = False

DeviceExposure = _Device


# ---------------------------------------------------------------------------
# Criterion wrapper — uses _ prefixed domain types to avoid name clash
# ---------------------------------------------------------------------------

class Criterion(BaseModel):
    ConditionOccurrence: Optional[_CondOcc] = None
    DrugExposure: Optional[_DrugExp] = None
    Measurement: Optional[_Meas] = None
    Observation: Optional[_Obs] = None
    VisitOccurrence: Optional[_Visit] = None
    Death: Optional[_Death] = None
    ProcedureOccurrence: Optional[_Proc] = None
    DeviceExposure: Optional[_Device] = None

    def domain(self) -> Optional[str]:
        for field in ["ConditionOccurrence", "DrugExposure", "Measurement",
                      "Observation", "VisitOccurrence", "Death",
                      "ProcedureOccurrence", "DeviceExposure"]:
            if getattr(self, field) is not None:
                return field
        return None


# ---------------------------------------------------------------------------
# Demographic criteria
# ---------------------------------------------------------------------------

class DemographicCriteria(BaseModel):
    Age: Optional[NumericRange] = None
    Gender: Optional[List[int]] = None  # 8507=Male, 8532=Female


# ---------------------------------------------------------------------------
# Criteria group (inclusion rule body) — self-referential
# ---------------------------------------------------------------------------

class CriteriaGroup(BaseModel):
    Type: Literal["ALL", "ANY", "AT_LEAST", "AT_MOST"] = "ALL"
    Count: Optional[int] = None
    CriteriaList: List[Criterion] = Field(default_factory=list)
    DemographicCriteriaList: List[DemographicCriteria] = Field(default_factory=list)
    Groups: List["CriteriaGroup"] = Field(default_factory=list)

CriteriaGroup.model_rebuild()


# ---------------------------------------------------------------------------
# Inclusion rules
# ---------------------------------------------------------------------------

class InclusionRule(BaseModel):
    name: str
    description: str = ""
    expression: CriteriaGroup = Field(default_factory=CriteriaGroup)


# ---------------------------------------------------------------------------
# Primary criteria — uses _ prefix to avoid field name collision
# ---------------------------------------------------------------------------

class _ObsWindow(BaseModel):
    PriorDays: int = 0
    PostDays: int = 0

ObservationWindow = _ObsWindow


class _PrimaryC(BaseModel):
    CriteriaList: List[Criterion] = Field(default_factory=list)
    ObservationWindow: _ObsWindow = Field(default_factory=_ObsWindow)
    PrimaryCriteriaLimit: Literal["First", "Last", "All"] = "First"

PrimaryCriteria = _PrimaryC


# ---------------------------------------------------------------------------
# End strategy
# ---------------------------------------------------------------------------

class DateOffsetStrategy(BaseModel):
    DateField: Literal["StartDate", "EndDate"] = "EndDate"
    Offset: int = 0


class CustomEraStrategy(BaseModel):
    DrugCodesetId: Optional[int] = None
    GapDays: int = 0
    Offset: int = 0


class _EndStrat(BaseModel):
    DateOffset: Optional[DateOffsetStrategy] = None
    CustomEra: Optional[CustomEraStrategy] = None

EndStrategy = _EndStrat


# ---------------------------------------------------------------------------
# Collapse settings
# ---------------------------------------------------------------------------

class _CollapseSet(BaseModel):
    CollapseType: Literal["ERA", "NONE"] = "ERA"
    EraPad: int = 0

CollapseSettings = _CollapseSet


# ---------------------------------------------------------------------------
# Expression limit
# ---------------------------------------------------------------------------

class _ExprLim(BaseModel):
    Type: Literal["First", "Last", "All"] = "All"

ExpressionLimit = _ExprLim


# ---------------------------------------------------------------------------
# Root expression
# ---------------------------------------------------------------------------

class CirceExpression(BaseModel):
    ConceptSets: List[ConceptSet] = Field(default_factory=list)
    PrimaryCriteria: _PrimaryC = Field(default_factory=_PrimaryC)
    InclusionRules: List[InclusionRule] = Field(default_factory=list)
    EndStrategy: Optional[_EndStrat] = None
    CollapseSettings: _CollapseSet = Field(default_factory=_CollapseSet)
    ExpressionLimit: _ExprLim = Field(default_factory=_ExprLim)
    CensoringCriteria: List[Criterion] = Field(default_factory=list)
